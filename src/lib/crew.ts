import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import {
  CREW_RANKS,
  REFERRAL_MILES,
  WELCOME_GIFT_LIMIT,
  WELCOME_GIFT_MILES,
  YEAR_MS,
  crewNumber,
  crewStatus,
  isValidPhone,
  normalizePhone,
  rewardAvailable,
  rewardsUpTo,
  waLink,
} from "@/lib/crew-ranks";

type Db = Prisma.TransactionClient;

/**
 * Dirección pública de la Tripulación (cueroswearsclub.store, conectado a
 * este proyecto en Vercel). Se puede cambiar con CREW_PUBLIC_URL.
 */
export function crewPublicUrl() {
  return (process.env.CREW_PUBLIC_URL || "https://cueroswearsclub.store").replace(/\/$/, "");
}

// ---------------------------------------------------------------------------
// Enlace personal: abre la tarjeta del tripulante sin contraseña. Va firmado
// con SESSION_SECRET para que nadie pueda inventar el de otra persona.
// ---------------------------------------------------------------------------

function sign(id: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Falta SESSION_SECRET");
  return createHmac("sha256", secret).update(`crew:${id}`).digest("base64url").slice(0, 22);
}

export function memberToken(id: string) {
  return `${id}.${sign(id)}`;
}

function sameSig(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Enlace de consulta: lo da "Ya soy tripulante" con solo el WhatsApp. Abre la
 * tarjeta, pero oculta el correo y no deja cambiar datos ya guardados.
 */
export function memberViewToken(id: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("Falta SESSION_SECRET");
  const sig = createHmac("sha256", secret).update(`crew-view:${id}`).digest("base64url").slice(0, 22);
  return `${id}.v.${sig}`;
}

/** Quién abre la tarjeta: full = enlace personal (WhatsApp de bienvenida o registro). */
export function memberAccess(token: string | null | undefined): { id: string; full: boolean } | null {
  if (!token) return null;
  const parts = String(token).split(".");
  if (parts.length === 2 && parts[0] && sameSig(sign(parts[0]), parts[1])) return { id: parts[0], full: true };
  if (parts.length === 3 && parts[1] === "v" && parts[0] && sameSig(memberViewToken(parts[0]), String(token)))
    return { id: parts[0], full: false };
  return null;
}

export function memberIdFromToken(token: string | null | undefined): string | null {
  return memberAccess(token)?.id ?? null;
}

export function memberCardUrl(id: string) {
  return `${crewPublicUrl()}/mi?c=${memberToken(id)}`;
}

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

const memberInclude = {
  entries: { orderBy: { createdAt: "desc" } },
  deliveries: true,
  referredBy: { select: { id: true, firstName: true } },
} as const satisfies Prisma.CrewMemberInclude;

export async function loadMember(where: { id: string } | { phone: string }) {
  return prisma.crewMember.findUnique({ where, include: memberInclude });
}

export type LoadedMember = NonNullable<Awaited<ReturnType<typeof loadMember>>>;

/** Resumen listo para mostrar (rango vigente, premios, próximo rango). */
export function memberView(m: LoadedMember, now = new Date()) {
  const st = crewStatus(m, m.entries, now);
  const next = CREW_RANKS[st.level + 1] ?? null;
  const rewards = rewardsUpTo(st.level).map((r) => ({
    ...r,
    available: rewardAvailable(r, m.birthday, m.deliveries, now),
  }));
  return {
    id: m.id,
    number: m.number,
    numberLabel: crewNumber(m.number),
    firstName: m.firstName,
    lastName: m.lastName,
    phone: m.phone,
    birthday: m.birthday,
    email: m.email,
    level: st.level,
    rankName: CREW_RANKS[st.level].name,
    until: st.until.toISOString(),
    yearMiles: st.yearMiles,
    nextName: next?.name ?? null,
    nextMissing: next ? Math.max(0, next.miles - st.yearMiles) : 0,
    progress: next
      ? Math.min(100, Math.round(((st.yearMiles - CREW_RANKS[st.level].miles) / (next.miles - CREW_RANKS[st.level].miles)) * 100))
      : 100,
    rewards,
    pending: rewards.filter((r) => r.available === true).map((r) => ({ id: r.id, label: r.label })),
    /** WhatsApp listo para enviarle el enlace de su tarjeta (solo caja / administrador). */
    cardLinkWa: waLink(m.phone, cardLinkMessage(m.firstName, m.id)),
    history: m.entries.slice(0, 8).map((e) => ({
      id: e.id,
      miles: e.miles,
      kind: e.kind,
      note: e.note,
      at: e.createdAt.toISOString(),
    })),
  };
}

export type MemberView = ReturnType<typeof memberView>;

export async function crewCounts() {
  const [total, maxGift] = await Promise.all([
    prisma.crewMember.count(),
    prisma.crewMember.count({ where: { number: { lte: WELCOME_GIFT_LIMIT } } }),
  ]);
  return { total, giftLeft: Math.max(0, WELCOME_GIFT_LIMIT - maxGift) };
}

// ---------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------

/** Recalcula y guarda el rango vigente de un tripulante (tras sumar millas). */
async function saveLevel(db: Db, memberId: string, before?: { level: number }) {
  const m = await db.crewMember.findUniqueOrThrow({ where: { id: memberId }, include: { entries: true } });
  const st = crewStatus(m, m.entries);
  await db.crewMember.update({ where: { id: memberId }, data: { level: st.level, levelUntil: st.until } });
  return { ...st, rankUp: before ? st.level > before.level : false };
}

export type NewMemberInput = {
  phone: string;
  firstName: string;
  lastName: string;
  refPhone?: string;
  createdByUserId?: string | null;
  source?: string | null;
};

/** Etiqueta de origen segura: minúsculas, números y guiones (máx. 40). */
export function cleanSource(raw: string | null | undefined) {
  const s = String(raw ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  return s || null;
}

/**
 * Inscribe a un tripulante: le da su número, el regalo de la campaña
 * Primeros 100 (si aplica) y guarda quién lo invitó.
 */
export async function createMember(input: NewMemberInput) {
  const phone = normalizePhone(input.phone);
  if (!isValidPhone(phone)) throw new Error("Revisa el número de WhatsApp.");
  const firstName = input.firstName.trim().slice(0, 60);
  const lastName = input.lastName.trim().slice(0, 60);
  if (!firstName || !lastName) throw new Error("Escribe nombre y apellido.");

  let referredById: string | null = null;
  if (input.refPhone) {
    const ref = normalizePhone(input.refPhone);
    if (ref && ref !== phone) {
      const r = await prisma.crewMember.findUnique({ where: { phone: ref }, select: { id: true } });
      referredById = r?.id ?? null;
    }
  }

  // El número de tripulante es correlativo; si dos registros chocan, se reintenta.
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        const existing = await tx.crewMember.findUnique({ where: { phone } });
        if (existing) return { member: existing, created: false, gift: false };
        const last = await tx.crewMember.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
        const number = (last?.number ?? 0) + 1;
        const member = await tx.crewMember.create({
          data: {
            phone,
            number,
            firstName,
            lastName,
            levelUntil: new Date(Date.now() + YEAR_MS),
            referredById,
            createdByUserId: input.createdByUserId ?? null,
            source: cleanSource(input.source),
          },
        });
        const gift = number <= WELCOME_GIFT_LIMIT;
        if (gift) {
          await tx.crewMilesEntry.create({
            data: {
              memberId: member.id,
              miles: WELCOME_GIFT_MILES,
              kind: "REGALO",
              note: "Regalo Primeros 100",
              createdByUserId: input.createdByUserId ?? null,
            },
          });
          await saveLevel(tx, member.id);
        }
        return { member, created: true, gift };
      });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "P2002" && attempt < 3) continue;
      throw err;
    }
  }
  throw new Error("No se pudo inscribir. Intenta de nuevo.");
}

/** Total en US$ de una venta de caja, a partir de su referencia. */
async function saleTotal(saleRef: string): Promise<{ total: number; note: string } | null> {
  const [kind, id] = saleRef.split(":");
  if (!id) return null;
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  if (kind === "C") {
    const lines = await prisma.sale.findMany({
      where: { groupId: id, createdAt: { gte: since } },
      include: { product: { select: { name: true } } },
    });
    if (!lines.length) return null;
    const total = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    const note = lines.map((l) => l.product.name).slice(0, 3).join(", ");
    return { total, note: note || "Compra" };
  }
  if (kind === "G") {
    const sale = await prisma.granizadoSale.findUnique({ where: { id } });
    if (!sale || sale.voided || sale.createdAt < since) return null;
    return { total: sale.totalUSD, note: "Granizados" };
  }
  return null;
}

export type AwardResult = {
  miles: number;
  memberId: string;
  created: boolean;
  gift: boolean;
  rankUp: boolean;
  referrer: { id: string; firstName: string; phone: string } | null;
};

/**
 * Suma las millas de una venta de caja (1 milla por cada US$1). Si es la
 * primera compra de alguien que vino invitado, paga 20 millas a cada uno.
 */
export async function awardSale(memberId: string, saleRef: string, userId: string | null): Promise<AwardResult> {
  const sale = await saleTotal(saleRef);
  if (!sale) throw new Error("No encontramos esa venta (o ya tiene más de 7 días).");
  return awardMiles(memberId, saleRef, sale.total, sale.note, userId);
}

/**
 * Suma millas de una compra ya verificada (caja o tienda en línea). saleRef
 * es único: la misma compra nunca suma dos veces.
 */
export async function awardMiles(
  memberId: string,
  saleRef: string,
  total: number,
  note: string,
  userId: string | null
): Promise<AwardResult> {
  const sale = { total, note };
  const miles = Math.floor(sale.total);
  if (miles < 1) throw new Error("Esta venta es menor a US$1 y no suma millas.");

  return prisma.$transaction(async (tx) => {
    const already = await tx.crewMilesEntry.findUnique({ where: { saleRef } });
    if (already) throw new Error("Esta venta ya sumó millas a un tripulante.");
    const member = await tx.crewMember.findUniqueOrThrow({ where: { id: memberId }, include: { entries: true } });
    const before = crewStatus(member, member.entries);

    await tx.crewMilesEntry.create({
      data: { memberId, miles, kind: "COMPRA", note: sale.note, amountUSD: sale.total, saleRef, createdByUserId: userId },
    });

    let referrer: AwardResult["referrer"] = null;
    const purchases = member.entries.filter((e) => e.kind === "COMPRA").length;
    if (member.referredById && !member.referralPaid && purchases === 0) {
      const r = await tx.crewMember.findUnique({ where: { id: member.referredById } });
      if (r) {
        const rBefore = crewStatus(r, await tx.crewMilesEntry.findMany({ where: { memberId: r.id } }));
        await tx.crewMilesEntry.createMany({
          data: [
            { memberId, miles: REFERRAL_MILES, kind: "REFERIDO", note: `Invitado por ${r.firstName}`, createdByUserId: userId },
            { memberId: r.id, miles: REFERRAL_MILES, kind: "REFERIDO", note: `Por invitar a ${member.firstName}`, createdByUserId: userId },
          ],
        });
        await saveLevel(tx, r.id, rBefore);
        referrer = { id: r.id, firstName: r.firstName, phone: r.phone };
      }
      await tx.crewMember.update({ where: { id: memberId }, data: { referralPaid: true } });
    }

    const after = await saveLevel(tx, memberId, before);
    return { miles, memberId, created: false, gift: false, rankUp: after.rankUp, referrer };
  });
}

export async function deliverReward(memberId: string, rewardId: string, userId: string | null) {
  const m = await loadMember({ id: memberId });
  if (!m) throw new Error("Tripulante no encontrado.");
  const view = memberView(m);
  const reward = view.rewards.find((r) => r.id === rewardId);
  if (!reward || reward.available !== true) throw new Error("Ese premio no está disponible para entregar.");
  await prisma.crewRewardDelivery.create({ data: { memberId, rewardId, deliveredByUserId: userId } });
}

// ---------------------------------------------------------------------------
// Mensajes de WhatsApp (el cajero los envía con un toque)
// ---------------------------------------------------------------------------

/** Une líneas de un mensaje sin dejar líneas vacías repetidas. */
function lines(parts: (string | false | null | undefined)[]) {
  return parts
    .filter((l): l is string => typeof l === "string")
    .filter((l, i, a) => l !== "" || (a[i - 1] ?? "") !== "")
    .join("\n");
}

export function welcomeMessage(v: MemberView, opts: { gift: boolean; referrerName?: string | null }) {
  return lines([
    `⚓ *¡${v.firstName}, te damos la bienvenida a la Tripulación Wears!*`,
    ``,
    `🎫 Tripulante *${v.numberLabel}*`,
    `🏅 Rango *${v.rankName}* · ${v.yearMiles} millas`,
    opts.gift && `🎉 Incluye ${WELCOME_GIFT_MILES} millas de regalo por ser de los primeros ${WELCOME_GIFT_LIMIT}`,
    opts.referrerName && `🤝 Tú y ${opts.referrerName} ganaron ${REFERRAL_MILES} millas cada uno`,
    `🍧 Tu granizado Grumete va por nosotros`,
    ``,
    `🎂 Déjanos tu cumpleaños y tu correo para recibir tu regalo y nuestras promociones:`,
    memberCardUrl(v.id),
    ``,
    `_1 milla = US$1 en Wears_`,
    `*Att. Wears*`,
  ]);
}

export function rankUpMessage(v: MemberView) {
  return lines([
    `⚓ *¡Felicidades ${v.firstName}! Subiste a ${v.rankName}*`,
    ``,
    `🔓 Desbloqueaste:`,
    ...CREW_RANKS[v.level].rewards.map((r) => `   • ${r.label}`),
    ``,
    `🏅 Llevas *${v.yearMiles} millas* este año`,
    `Mira tus premios 👇`,
    memberCardUrl(v.id),
    ``,
    `*Att. Wears*`,
  ]);
}

export function summaryMessage(v: MemberView, miles: number) {
  return lines([
    `⚓ *¡Gracias por tu compra, ${v.firstName}!*`,
    ``,
    `✨ Sumaste *+${miles} millas*`,
    `🏅 Llevas *${v.yearMiles} millas* · Rango *${v.rankName}*`,
    v.nextName && `🧭 Te faltan ${v.nextMissing} para *${v.nextName}*`,
    ``,
    `Tus premios 👇`,
    memberCardUrl(v.id),
    ``,
    `*Att. Wears*`,
  ]);
}

export function referrerMessage(r: MemberView, invitedName: string) {
  return lines([
    `⚓ *¡${r.firstName}, ganaste ${REFERRAL_MILES} millas!*`,
    ``,
    `🤝 ${invitedName} se unió a la Tripulación Wears con tu invitación.`,
    `🏅 Ya llevas *${r.yearMiles} millas* · Rango *${r.rankName}*`,
    ``,
    `Mira tus premios 👇`,
    memberCardUrl(r.id),
    ``,
    `*Att. Wears*`,
  ]);
}

export function cardLinkMessage(firstName: string, id: string, url = memberCardUrl(id)) {
  return lines([
    `⚓ *${firstName}, aquí está tu tarjeta de la Tripulación Wears*`,
    ``,
    `🏅 Tu rango, tus millas y tus premios 👇`,
    url,
    ``,
    `🔒 _Es personal: no la compartas._`,
    `*Att. Wears*`,
  ]);
}

/** Enlace de la tarjeta en el mismo dominio donde se está viendo la página. */
export function memberCardUrlForHost(id: string, host: string | null, proto = "https") {
  if (!host) return memberCardUrl(id);
  const base = /cueroswearsclub\.store$/i.test(host) ? `${proto}://${host}` : `${proto}://${host}/tripulacion`;
  return `${base}/mi?c=${memberToken(id)}`;
}

/** Número de WhatsApp de Wears al que el cliente puede escribir. */
export function wearsWhatsApp() {
  return (process.env.CREW_WHATSAPP_NUMBER || "584241137861").replace(/\D/g, "");
}

/**
 * Envía el enlace de la tarjeta por la API de WhatsApp (plantilla aprobada
 * en Meta). Devuelve false si la API no está configurada o falla, para que
 * el enlace se envíe desde la caja.
 */
export async function sendCardLinkByApi(phone: string, firstName: string, id: string): Promise<boolean> {
  const { WHATSAPP_TOKEN, WHATSAPP_PHONE_ID } = process.env;
  if (!WHATSAPP_TOKEN || !WHATSAPP_PHONE_ID) return false;
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone,
        type: "template",
        template: {
          name: process.env.CREW_WA_TEMPLATE || "tarjeta_tripulacion",
          language: { code: "es" },
          components: [
            {
              type: "body",
              parameters: [
                { type: "text", text: firstName },
                { type: "text", text: memberCardUrl(id) },
              ],
            },
          ],
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
