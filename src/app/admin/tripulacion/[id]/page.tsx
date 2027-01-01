import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { loadMember, memberCardUrl, memberView } from "@/lib/crew";
import { CREW_RANKS, REWARD_BY_ID, birthdayLabel, prettyPhone } from "@/lib/crew-ranks";
import { RankBadge } from "@/components/crew-icons";
import { adminDeliverReward } from "../actions";
import AdjustForm from "../adjust-form";
import DeleteMemberForm from "../delete-form";
import EditMemberForm from "../edit-form";


const KIND_LABEL: Record<string, string> = { COMPRA: "Compra", REGALO: "Regalo", REFERIDO: "Referido", AJUSTE: "Ajuste" };
const fmt = (d: Date) => d.toLocaleString("es-VE", { timeZone: "America/Caracas", dateStyle: "medium", timeStyle: "short" });

export default async function AdminTripulanteDetalle({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const m = await loadMember({ id });
  if (!m) notFound();
  const v = memberView(m);
  const until = new Date(v.until).toLocaleDateString("es-VE", { timeZone: "America/Caracas", dateStyle: "long" });

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/admin/tripulacion" className="text-sm text-wears-espresso/60 hover:underline">
        ← Tripulación Wears
      </Link>

      <div className="flex items-center gap-4 rounded-xl border border-wears-tan/30 bg-white p-5">
        <RankBadge icon={CREW_RANKS[v.level].icon} size="lg" />
        <div className="min-w-0">
          <p className="text-xs text-wears-espresso/60">Tripulante {v.numberLabel}</p>
          <h1 className="text-2xl font-semibold">
            {v.firstName} {v.lastName}
          </h1>
          <p className="text-sm text-wears-espresso/70">
            {v.rankName} · <b>{v.yearMiles}</b> millas en 12 meses · vigente hasta el {until}
          </p>
          <p className="text-sm text-wears-espresso/70">
            {prettyPhone(v.phone)} · Correo: {m.email ?? "sin registrar"}
            {m.email && !m.emailOptIn && " (no quiere promociones)"} · Cumpleaños: {birthdayLabel(v.birthday) ?? "sin registrar"}
            {m.referredBy && <> · Invitado por {m.referredBy.firstName}</>}
            {m.source && <> · Llegó por: {m.source}</>}
          </p>
          <a
            href={memberCardUrl(v.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex rounded-full bg-wears-black px-4 py-2 text-sm text-wears-cream"
          >
            Ver su tarjeta
          </a>
        </div>
      </div>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5">
        <h2 className="mb-1 font-semibold">Corregir datos</h2>
        <p className="mb-3 text-xs text-wears-espresso/60">Por ejemplo, si se registró con el WhatsApp mal escrito.</p>
        <EditMemberForm
          member={{ id: m.id, firstName: m.firstName, lastName: m.lastName, phone: m.phone, email: m.email, emailOptIn: m.emailOptIn, birthday: m.birthday }}
        />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5">
        <h2 className="mb-3 font-semibold">Premios por entregar</h2>
        {v.pending.length ? (
          <ul className="flex flex-col gap-2">
            {v.pending.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3">
                <span className="text-sm">{p.label}</span>
                <form action={adminDeliverReward.bind(null, v.id, p.id)}>
                  <button className="rounded-full border border-wears-gold px-4 py-1.5 text-sm">Marcar entregado</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-wears-espresso/60">No tiene premios pendientes.</p>
        )}
        {m.deliveries.length > 0 && (
          <p className="mt-3 text-xs text-wears-espresso/60">
            Entregados:{" "}
            {m.deliveries
              .map((d) => `${REWARD_BY_ID[d.rewardId]?.short ?? d.rewardId} (${d.deliveredAt.toLocaleDateString("es-VE", { timeZone: "America/Caracas" })})`)
              .join(" · ")}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5">
        <h2 className="mb-1 font-semibold">Ajustar millas</h2>
        <p className="mb-3 text-xs text-wears-espresso/60">
          Para corregir errores o una venta de calzado anulada. Las ventas de granizados anuladas se descuentan solas.
        </p>
        <AdjustForm memberId={v.id} />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5">
        <h2 className="mb-3 font-semibold">Historial de millas</h2>
        <ul className="divide-y divide-wears-tan/15 text-sm">
          {m.entries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {e.note || KIND_LABEL[e.kind]}
                <span className="block text-xs text-wears-espresso/60">
                  {KIND_LABEL[e.kind]} · {fmt(e.createdAt)}
                  {e.amountUSD != null && ` · US$${e.amountUSD.toFixed(2)}`}
                </span>
              </span>
              <b className={e.miles < 0 ? "text-red-600" : "text-wears-gold"}>
                {e.miles > 0 ? "+" : ""}
                {e.miles}
              </b>
            </li>
          ))}
          {m.entries.length === 0 && <li className="py-2 text-wears-espresso/60">Sin movimientos.</li>}
        </ul>
      </section>
      <section className="rounded-xl border border-red-200 bg-red-50/50 p-5">
        <h2 className="mb-1 font-semibold text-red-700">Eliminar tripulante</h2>
        <p className="mb-3 text-xs text-wears-espresso/70">
          Para registros de prueba o duplicados. Se borran sus millas, premios y reseña, y no se puede deshacer.
        </p>
        <DeleteMemberForm memberId={v.id} />
      </section>
    </div>
  );
}
