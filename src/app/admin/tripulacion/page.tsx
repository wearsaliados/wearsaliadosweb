import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { crewCounts, crewPublicUrl } from "@/lib/crew";
import { ALL_REWARDS, CREW_RANKS, YEAR_MS, crewNumber, crewStatus, isBirthdayMonth, prettyPhone } from "@/lib/crew-ranks";
import { RankBadge, RewardTile } from "@/components/crew-icons";
import StatCard from "@/components/stat-card";
import { removeRewardPhoto, renumberMembers, setReviewStatus } from "./actions";
import PhotoUpload from "./photo-upload";
import CrewLinkRequests from "@/components/crew-link-requests";
import { pendingLinkRows } from "@/lib/crew-link-rows";


export default async function AdminTripulacionPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const { q = "" } = await searchParams;
  const now = new Date();

  const [counts, members, reviews, photos, linkRows] = await Promise.all([
    crewCounts(),
    prisma.crewMember.findMany({
      include: { entries: { where: { createdAt: { gte: new Date(now.getTime() - 3 * YEAR_MS) } } } },
      orderBy: { number: "asc" },
    }),
    prisma.crewReview.findMany({
      where: { status: "PENDIENTE" },
      include: { member: { select: { firstName: true, lastName: true, number: true } } },
      orderBy: { updatedAt: "asc" },
    }),
    prisma.crewRewardPhoto.findMany(),
    pendingLinkRows(),
  ]);
  const photoMap = Object.fromEntries(photos.map((p) => [p.rewardId, p.url]));

  const rows = members
    .map((m) => {
      const st = crewStatus(m, m.entries, now);
      const last = m.entries.reduce<Date | null>((a, e) => (!a || e.createdAt > a ? e.createdAt : a), null);
      return { m, st, last };
    })
    .sort((a, b) => b.st.yearMiles - a.st.yearMiles);

  const hasGaps = members.some((m, i) => m.number !== i + 1);
  const byLevel = CREW_RANKS.map((_, i) => rows.filter((r) => r.st.level === i).length);
  const bySource = Object.entries(
    rows.reduce<Record<string, number>>((acc, r) => {
      const k = r.m.source ?? "sin dato";
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => Number(b[1]) - Number(a[1]));
  const birthdays = rows.filter((r) => isBirthdayMonth(r.m.birthday, now)).length;
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, "");
  const filtered = needle
    ? rows.filter(
        ({ m }) =>
          `${m.firstName} ${m.lastName}`.toLowerCase().includes(needle) ||
          (digits && (m.phone.includes(digits) || String(m.number) === digits.replace(/^0+/, "")))
      )
    : rows;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Tripulación Wears</h1>
          <p className="text-sm text-wears-espresso/60">Programa de fidelización: 1 milla por cada US$1.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href="/admin/tripulacion/exportar" className="rounded-full bg-wears-black px-4 py-2 text-sm text-wears-cream">
            Descargar base de datos (Excel)
          </a>
          <a href={crewPublicUrl()} target="_blank" rel="noopener noreferrer" className="self-center text-sm text-wears-gold underline">
            Ver la página de clientes
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Tripulantes" value={counts.total.toLocaleString("es-VE")} />
        <StatCard label="Cupos Primeros 100" value={String(counts.giftLeft)} hint="con 30 millas de regalo" />
        <StatCard label="Cumplen este mes" value={String(birthdays)} hint={`${rows.filter((r) => r.m.email && r.m.emailOptIn).length} con correo para promociones`} />
        <StatCard label="Reseñas por aprobar" value={String(reviews.length)} tone={reviews.length ? "warning" : "default"} />
      </div>

      <CrewLinkRequests rows={linkRows} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {CREW_RANKS.map((r, i) => (
          <div key={r.name} className="flex flex-col items-center gap-1 rounded-xl border border-wears-tan/30 bg-white p-3 text-center">
            <RankBadge icon={r.icon} size="sm" />
            <p className="text-xl font-semibold">{byLevel[i]}</p>
            <p className="text-xs text-wears-espresso/60">{r.name}</p>
          </div>
        ))}
      </div>

      {bySource.length > 0 && (
        <section className="rounded-xl border border-wears-tan/30 bg-white p-4">
          <h2 className="text-sm font-semibold">¿De dónde llegan?</h2>
          <p className="mb-3 text-xs text-wears-espresso/60">
            Para medir un QR o una publicación, usa un enlace con su etiqueta, por ejemplo{" "}
            <code>{crewPublicUrl()}?origen=qr-vinil</code>
          </p>
          <div className="flex flex-wrap gap-2">
            {bySource.map(([k, n]) => (
              <span key={k} className="rounded-full bg-wears-sand/60 px-3 py-1 text-sm">
                {k}: <b>{n}</b>
              </span>
            ))}
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Reseñas por aprobar</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((r) => (
              <div key={r.id} className="overflow-hidden rounded-xl border border-wears-tan/30 bg-white">
                {r.photoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.photoUrl} alt="" className="aspect-[4/3] w-full object-cover" />
                )}
                <div className="p-4">
                  <p className="tracking-widest text-wears-gold">{"★".repeat(r.stars)}</p>
                  <p className="mt-1 text-sm">{r.text}</p>
                  <p className="mt-2 text-xs text-wears-espresso/60">
                    {r.member.firstName} {r.member.lastName} · {crewNumber(r.member.number)}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <form action={setReviewStatus.bind(null, r.id, "APROBADA")}>
                      <button className="rounded-full bg-wears-gold px-4 py-2 text-sm font-medium text-wears-black">Aprobar</button>
                    </form>
                    <form action={setReviewStatus.bind(null, r.id, "DESCARTADA")}>
                      <button className="rounded-full border border-wears-tan/40 px-4 py-2 text-sm">Descartar</button>
                    </form>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold">Fotos de premios</h2>
        <p className="mb-3 text-sm text-wears-espresso/60">
          Sube una foto real de cada premio. Mientras no tenga foto, los clientes ven su ícono.
        </p>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {ALL_REWARDS.map((w) => (
            <RewardTile key={w.id} id={w.id} label={w.short} photoUrl={photoMap[w.id]}>
              <PhotoUpload rewardId={w.id} hasPhoto={!!photoMap[w.id]} />
              {photoMap[w.id] && (
                <form action={removeRewardPhoto.bind(null, w.id)}>
                  <button className="text-xs text-wears-espresso/60 underline">Quitar foto</button>
                </form>
              )}
            </RewardTile>
          ))}
        </div>
      </section>

      <section>
        {hasGaps && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-wears-gold/50 bg-wears-gold/10 p-4">
            <p className="text-sm">
              Hay números de tripulante saltados (por registros eliminados). Puedes reordenarlos para que queden seguidos
              desde el Nº 001, respetando el orden de llegada.
            </p>
            <form action={renumberMembers}>
              <button className="rounded-full bg-wears-black px-4 py-2 text-sm text-wears-cream">Reordenar números</button>
            </form>
          </div>
        )}
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold">Tripulantes</h2>
          <form className="flex gap-2">
            <input
              name="q"
              defaultValue={q}
              placeholder="Nombre, teléfono o Nº"
              className="rounded-lg border border-wears-tan/40 px-3 py-2 text-sm"
            />
            <button className="rounded-full bg-wears-black px-4 py-2 text-sm text-wears-cream">Buscar</button>
          </form>
        </div>
        <div className="overflow-x-auto rounded-xl border border-wears-tan/30 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-wears-sand/50 text-left text-xs uppercase tracking-wide text-wears-espresso/60">
              <tr>
                <th className="px-3 py-2">Nº</th>
                <th className="px-3 py-2">Tripulante</th>
                <th className="px-3 py-2">Rango</th>
                <th className="px-3 py-2 text-right">Millas (12 m)</th>
                <th className="px-3 py-2">Última actividad</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-wears-tan/15">
              {filtered.map(({ m, st, last }) => (
                <tr key={m.id} className="cursor-pointer hover:bg-wears-cream/60">
                  <td className="p-0 text-wears-espresso/60">
                    <Link href={`/admin/tripulacion/${m.id}`} className="block px-3 py-2">{crewNumber(m.number)}</Link>
                  </td>
                  <td className="p-0">
                    <Link href={`/admin/tripulacion/${m.id}`} className="block px-3 py-2">
                      <span className="font-medium">
                        {m.firstName} {m.lastName}
                      </span>
                      <span className="block text-xs text-wears-espresso/60">
                        {prettyPhone(m.phone)}
                        {m.email && ` · ${m.email}`}
                        {isBirthdayMonth(m.birthday, now) && " · 🎂 cumple este mes"}
                      </span>
                    </Link>
                  </td>
                  <td className="p-0">
                    <Link href={`/admin/tripulacion/${m.id}`} className="block px-3 py-2">{CREW_RANKS[st.level].name}</Link>
                  </td>
                  <td className="p-0 text-right font-semibold">
                    <Link href={`/admin/tripulacion/${m.id}`} className="block px-3 py-2">{st.yearMiles}</Link>
                  </td>
                  <td className="p-0 text-wears-espresso/60">
                    <Link href={`/admin/tripulacion/${m.id}`} className="block px-3 py-2">
                      {last ? last.toLocaleDateString("es-VE", { timeZone: "America/Caracas" }) : "—"}
                    </Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-wears-espresso/60">
                    {rows.length ? "Nadie coincide con esa búsqueda." : "Todavía no hay tripulantes."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
