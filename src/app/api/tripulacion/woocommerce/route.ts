import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { awardMiles, createMember } from "@/lib/crew";
import { isValidPhone, normalizePhone } from "@/lib/crew-ranks";

/**
 * Recibe los avisos (webhooks) de WooCommerce de Cueroswears.com y suma las
 * millas de la Tripulación Wears cuando un pedido queda pagado.
 *
 * En WooCommerce › Ajustes › Avanzado › Webhooks:
 *   Tema: "Pedido actualizado" · URL: https://www.aliadoswears.com/api/tripulacion/woocommerce
 *   Secreto: el mismo valor de la variable CREW_WC_SECRET en Vercel.
 *
 * - Pedido pagado ("processing", "completed" y los estados propios de la tienda
 *   En preparación, En camino y Entregado): inscribe al cliente si no existe
 *   (por su teléfono de facturación) y suma 1 milla por US$1 (referencia W:<id>).
 * - Pendiente de pago, En verificación y En espera: aún no suma.
 * - Pedido "cancelled", "refunded" o "failed": descuenta esas millas.
 * Todo aviso sin firma válida se rechaza.
 */

const PAID = new Set(["processing", "completed"]);
const UNDONE = new Set(["cancelled", "refunded", "failed"]);
/** Estados propios de Cueroswears.com que ya significan pago confirmado. */
const PAID_WORDS = /prepar|camino|envi|entreg|despach|ship|deliver|complet/;

function normStatus(raw: string) {
  return raw
    .toLowerCase()
    .replace(/^wc-/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
const isPaid = (st: string) => PAID.has(st) || PAID_WORDS.test(st);

function validSignature(body: string, signature: string | null, secret: string) {
  if (!signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(body, "utf8").digest("base64"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

type WcOrder = {
  id?: number | string;
  status?: string;
  currency?: string;
  total?: string | number;
  billing?: { first_name?: string; last_name?: string; phone?: string; email?: string };
  line_items?: { name?: string }[];
};

export async function POST(req: Request) {
  const secret = process.env.CREW_WC_SECRET;
  if (!secret) return Response.json({ ok: false, error: "CREW_WC_SECRET no configurado" }, { status: 503 });

  const body = await req.text();
  // Al crear el webhook, WooCommerce manda una prueba ("webhook_id=…") que no es un pedido.
  if (!body.trim().startsWith("{")) return Response.json({ ok: true, ping: true });
  if (!validSignature(body, req.headers.get("x-wc-webhook-signature"), secret)) {
    return Response.json({ ok: false, error: "firma inválida" }, { status: 401 });
  }

  let order: WcOrder;
  try {
    order = JSON.parse(body);
  } catch {
    return Response.json({ ok: false, error: "JSON inválido" }, { status: 400 });
  }
  if (!order.id || !order.status) return Response.json({ ok: true, ignored: "no es un pedido" });

  const saleRef = `W:${order.id}`;

  const status = normStatus(order.status);
  if (UNDONE.has(status) || /cancel|reembols|fallid/.test(status)) {
    const removed = await prisma.crewMilesEntry.deleteMany({ where: { saleRef } });
    return Response.json({ ok: true, removed: removed.count });
  }
  if (!isPaid(status)) return Response.json({ ok: true, ignored: `estado ${order.status}` });

  const currency = (order.currency || "USD").toUpperCase();
  if (currency !== "USD") return Response.json({ ok: true, ignored: `moneda ${currency}` });
  const total = Number(order.total);
  if (!(total >= 1)) return Response.json({ ok: true, ignored: "monto menor a US$1" });

  const b = order.billing ?? {};
  const phone = normalizePhone(b.phone ?? "");
  if (!isValidPhone(phone)) return Response.json({ ok: true, ignored: "teléfono inválido" });

  if (await prisma.crewMilesEntry.findUnique({ where: { saleRef } })) {
    return Response.json({ ok: true, ignored: "pedido ya sumado" });
  }

  try {
    let member = await prisma.crewMember.findUnique({ where: { phone } });
    let created = false;
    if (!member) {
      const res = await createMember({
        phone,
        firstName: b.first_name?.trim() || "Cliente",
        lastName: b.last_name?.trim() || "Wears",
        source: "tienda-online",
      });
      member = res.member;
      created = res.created;
      const email = (b.email ?? "").trim().toLowerCase();
      if (created && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        await prisma.crewMember.update({ where: { id: member.id }, data: { email } });
      }
    }
    const names = (order.line_items ?? []).map((l) => l.name).filter(Boolean).slice(0, 3).join(", ");
    const r = await awardMiles(member.id, saleRef, total, `Tienda en línea #${order.id}${names ? ` · ${names}` : ""}`, null);
    // El cajero ve en la pestaña Tripulación a quién enviarle su tarjeta por WhatsApp.
    await prisma.crewLinkRequest.create({ data: { memberId: member.id } });
    return Response.json({ ok: true, memberId: member.id, created, miles: r.miles });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2002") return Response.json({ ok: true, ignored: "pedido ya sumado" });
    console.error("woocommerce webhook", err);
    return Response.json({ ok: false, error: "no se pudo procesar" }, { status: 500 });
  }
}
