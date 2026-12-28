import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { crewPublicUrl, loadMember, memberAccess, memberCardUrlForHost, memberView } from "@/lib/crew";
import { CREW_RANKS, REFERRAL_MILES, birthdayLabel, waLink } from "@/lib/crew-ranks";
import { CrewIcon, RankBadge, RewardTile } from "@/components/crew-icons";
import WearsAnchorLogo from "@/components/wears-logo";
import { ProfileForm, ReviewForm } from "./card-forms";


const KIND_LABEL: Record<string, string> = { COMPRA: "Compra", REGALO: "Regalo", REFERIDO: "Referido", AJUSTE: "Ajuste" };

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MiTarjetaPage({ searchParams }: { searchParams: Promise<{ c?: string; nuevo?: string }> }) {
  const { c, nuevo } = await searchParams;
  const access = memberAccess(c);
  const m = access ? await loadMember({ id: access.id }) : null;

  if (!m || !c) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold">No encontramos tu tarjeta</h1>
        <p className="mt-2 text-wears-espresso/70">Abre el enlace que te llegó por WhatsApp o entra con tu número de tripulante.</p>
        <Link href="/tripulacion" className="mt-6 inline-flex min-h-[48px] items-center rounded-xl bg-wears-black px-5 font-bold text-wears-cream">
          Ir a la Tripulación
        </Link>
      </main>
    );
  }

  const v = memberView(m);
  const [photos, review] = await Promise.all([
    prisma.crewRewardPhoto.findMany(),
    prisma.crewReview.findUnique({ where: { memberId: m.id } }),
  ]);
  const photoMap = Object.fromEntries(photos.map((p) => [p.rewardId, p.url]));
  const until = new Date(v.until).toLocaleDateString("es-VE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Caracas" });
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  // El enlace para guardar es el mismo con el que se abrió (consulta o personal).
  const myUrl = memberCardUrlForHost(v.id, host, proto).replace(/\?c=.*$/, `?c=${c}`);
  const selfLink = waLink(
    v.phone,
    [`⚓ *Mi tarjeta · Tripulación Wears*`, ``, `🎫 Tripulante *${v.numberLabel}* · ${v.rankName}`, `Mis millas y mis premios 👇`, myUrl].join("\n")
  );
  const publicBase = host
    ? /cueroswearsclub\.store$/i.test(host)
      ? `${proto}://${host}`
      : `${proto}://${host}/tripulacion`
    : crewPublicUrl();
  const invite = [
    `⚓ *¡Te invito a la Tripulación Wears!*`,
    ``,
    `Por cada US$1 en Wears ganas 1 milla y desbloqueas premios 🎁`,
    `Regístrate con mi enlace y con tu primera compra *los dos ganamos ${REFERRAL_MILES} millas* 🤝`,
    `${publicBase}?ref=${v.phone}`,
  ].join("\n");

  return (
    <>
      <header className="bg-wears-black text-wears-cream">
        <div className="mx-auto max-w-3xl px-4 pb-8 pt-6 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <Link href="/tripulacion" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-wears-tan">
              <WearsAnchorLogo className="h-7 w-7" /> Tripulación Wears
            </Link>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/wears-script-cream.png" alt="Wears" width={1200} height={270} className="h-8 w-auto" />
          </div>
          <p className="mt-6 text-lg text-wears-sand/70">Tripulante {v.numberLabel}</p>
          <div className="mt-1 flex items-center gap-4">
            <RankBadge icon={CREW_RANKS[v.level].icon} size="lg" />
            <div>
              <p className="text-sm text-wears-sand/70">Hola, {v.firstName}</p>
              <h1 className="text-4xl font-extrabold text-wears-tan">{v.rankName}</h1>
            </div>
          </div>

          <div className="mt-6 flex items-center px-1 py-2" aria-label="Tu ruta de rangos">
            {CREW_RANKS.map((r, i) => (
              <div key={r.name} className="flex flex-1 items-center last:flex-none">
                <span
                  title={r.name}
                  className={`flex shrink-0 items-center justify-center rounded-full ${
                    i === v.level ? "h-11 w-11 ring-[3px] ring-wears-tan/40" : "h-8 w-8"
                  } ${i <= v.level ? "bg-[radial-gradient(circle_at_35%_30%,#F1D58A,#B8892E)] text-wears-black" : "bg-white/10 text-wears-sand/40"}`}
                >
                  <CrewIcon id={r.icon} className={i === v.level ? "h-6 w-6" : "h-[18px] w-[18px]"} strokeWidth={2} />
                </span>
                {i < CREW_RANKS.length - 1 && <span className={`h-[3px] min-w-2 flex-1 ${i < v.level ? "bg-wears-tan" : "bg-white/15"}`} />}
              </div>
            ))}
          </div>

          <p className="mt-6">
            <span className="text-5xl font-extrabold">{v.yearMiles.toLocaleString("es-VE")}</span>{" "}
            <span className="text-wears-sand/70">millas en los últimos 12 meses</span>
          </p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-wears-tan" style={{ width: `${v.progress}%` }} />
          </div>
          <p className="mt-2 text-sm text-wears-sand/70">
            {v.nextName ? (
              <>Te faltan <b className="text-wears-cream">{v.nextMissing}</b> millas para <b className="text-wears-cream">{v.nextName}</b>. </>
            ) : (
              "Llegaste al rango más alto. "
            )}
            Tu rango vale hasta el {until}.
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
        {nuevo && (
          <div className="mb-4">
            <h2 className="text-2xl font-extrabold">¡Bienvenido a bordo, {v.firstName}!</h2>
            <p className="mt-1 text-wears-espresso/70">Ya eres parte de la Tripulación Wears.</p>
          </div>
        )}
        {(!v.birthday || !v.email) && (
          <section className="mb-8 rounded-2xl border-2 border-wears-gold bg-white p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-wears-gold/15 text-wears-gold">
                <CrewIcon id="cumple" className="h-6 w-6" />
              </span>
              <h2 className="text-xl font-extrabold leading-tight">Completa tu perfil y recibe tu regalo de cumpleaños</h2>
            </div>
            <p className="mb-4 mt-2 text-sm text-wears-espresso/70">
              Te toma 10 segundos. Así no te pierdes tu regalo ni nuestras promociones, eventos y descuentos.
            </p>
            <ProfileForm token={c} needBirthday={!v.birthday} needEmail={!v.email} />
          </section>
        )}

        <h2 className="text-2xl font-extrabold">Tus premios</h2>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {v.rewards.map((r) => (
            <RewardTile key={r.id} id={r.id} label={r.short} photoUrl={photoMap[r.id]}>
              <span
                className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  r.available === false ? "border-wears-tan/40 text-wears-espresso/50" : "border-emerald-600 text-emerald-700"
                }`}
              >
                {r.available === null
                  ? "Activo"
                  : r.available
                    ? r.once === "bday" ? "Disponible este mes" : "Disponible"
                    : r.once === "bday"
                      ? v.birthday ? "En tu mes" : "Falta tu cumpleaños"
                      : "Ya lo recibiste"}
              </span>
            </RewardTile>
          ))}
        </div>
        <p className="mt-3 text-sm text-wears-espresso/60">Pide tus premios disponibles en la caja del Club Wears.</p>

        <a
          href={selfLink}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#1FA855] px-4 font-bold text-white"
        >
          Guardar mi tarjeta en mi WhatsApp
        </a>
        <p className="mt-2 text-center text-xs text-wears-espresso/60">Te la envías a ti mismo y la abres cuando quieras.</p>

        <section className="mt-5 rounded-2xl bg-wears-black p-5 text-wears-cream">
          <h2 className="text-xl font-extrabold">Invita a un tripulante</h2>
          <p className="mb-4 mt-1 text-wears-sand/80">
            Cuando tu invitado haga su primera compra, cada uno recibe {REFERRAL_MILES} millas.
          </p>
          <a
            href={waLink(null, invite)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[52px] items-center rounded-xl bg-[#1FA855] px-5 font-bold text-white"
          >
            Invitar por WhatsApp
          </a>
        </section>

        {v.birthday && v.email && (
          <section className="mt-5 rounded-2xl border border-wears-tan/30 bg-white p-5 text-sm text-wears-espresso/80">
            <h2 className="mb-1 text-xl font-extrabold text-wears-black">Tu perfil de tripulante</h2>
            <p>Te esperamos con un regalo el {birthdayLabel(v.birthday)}.</p>
            <p>Te escribiremos a {access?.full ? v.email : v.email.replace(/^(.).*(@.*)$/, "$1•••$2")}.</p>
          </section>
        )}

        {v.history.length > 0 && (
          <section className="mt-5 rounded-2xl border border-wears-tan/30 bg-white p-5">
            <h2 className="text-xl font-extrabold">Tus últimas millas</h2>
            <ul className="mt-3 divide-y divide-wears-tan/20">
              {v.history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>
                    {h.note || KIND_LABEL[h.kind]}
                    <span className="block text-xs text-wears-espresso/60">
                      {KIND_LABEL[h.kind]} · {new Date(h.at).toLocaleDateString("es-VE", { timeZone: "America/Caracas" })}
                    </span>
                  </span>
                  <b className={h.miles < 0 ? "text-red-600" : "text-wears-gold"}>
                    {h.miles > 0 ? "+" : ""}
                    {h.miles}
                  </b>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-5 rounded-2xl border border-wears-tan/30 bg-white p-5">
          <h2 className="text-xl font-extrabold">{review ? "Actualiza tu reseña" : "Deja tu reseña"}</h2>
          <p className="mb-3 mt-1 text-wears-espresso/70">
            {review?.status === "APROBADA"
              ? "Tu reseña ya está publicada. Si la cambias, la revisamos de nuevo."
              : review
                ? "Recibimos tu reseña y la estamos revisando."
                : "Cuéntanos tu experiencia y, si quieres, sube una foto con tu producto Wears."}
          </p>
          <ReviewForm token={c} />
        </section>
      </main>
    </>
  );
}
