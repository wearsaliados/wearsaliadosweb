import { prisma } from "@/lib/prisma";
import { cleanSource, crewCounts } from "@/lib/crew";
import { REFERRAL_MILES, WELCOME_GIFT_LIMIT, WELCOME_GIFT_MILES, normalizePhone, prettyPhone } from "@/lib/crew-ranks";
import WearsAnchorLogo from "@/components/wears-logo";
import CrewLadder from "./ladder";
import { OpenCardForm, RegisterForm, SeePrizesButton } from "./forms";


export default async function TripulacionPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; origen?: string }>;
}) {
  const { ref, origen } = await searchParams;
  const refDigits = ref ? normalizePhone(ref) : "";
  const [counts, photos, reviews] = await Promise.all([
    crewCounts(),
    prisma.crewRewardPhoto.findMany(),
    prisma.crewReview.findMany({
      where: { status: "APROBADA" },
      include: { member: { select: { firstName: true, lastName: true, level: true } } },
      orderBy: { updatedAt: "desc" },
      take: 12,
    }),
  ]);
  const photoMap = Object.fromEntries(photos.map((p) => [p.rewardId, p.url]));

  return (
    <>
      <header className="bg-wears-black text-wears-cream">
        <div className="mx-auto max-w-5xl px-5 pb-10 pt-8 sm:px-6">
          <div className="flex items-center gap-3">
            <WearsAnchorLogo className="h-10 w-10" />
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-wears-tan">Cueros Wears Club</p>
          </div>
          <h1 className="mt-8 flex flex-nowrap items-end gap-2 text-2xl font-bold leading-none tracking-tight sm:gap-3 sm:text-5xl">
            <span>Tripulación</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/wears-script-cream.png"
              alt="Wears"
              width={1200}
              height={273}
              className="h-[1.3em] w-auto shrink-0 translate-y-[0.12em]"
            />
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-center text-[15px] leading-relaxed text-wears-sand/75 sm:text-lg">
            Cada dólar que gastas en Wears es <b className="text-wears-tan">1 milla</b>. Sube de rango, de Grumete a
            Capitán, y desbloquea premios que se van sumando.
          </p>
          <div className="mt-8 flex items-center justify-between gap-3 sm:justify-center sm:gap-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sello-cuero.png" alt="Cuero 100% premium" width={400} height={397} className="h-12 w-auto shrink-0 opacity-90 sm:h-16" />
            <div className="flex min-w-0 flex-col items-center gap-3">
              <p className="inline-flex items-baseline gap-2 whitespace-nowrap rounded-full border border-wears-tan/50 px-4 py-1.5">
                <b className="text-xl text-wears-tan">{counts.total.toLocaleString("es-VE")}</b>
                <span className="text-sm text-wears-sand/85">tripulantes a bordo</span>
              </p>
              <SeePrizesButton
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-wears-tan px-5 py-2 text-sm font-bold text-wears-black shadow-lg shadow-black/30 transition hover:brightness-110"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="8" width="18" height="4" rx="1" />
                  <path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
                </svg>
                Ver mis premios
              </SeePrizesButton>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/sello-venezuela.png" alt="Diseñado en Venezuela" width={400} height={384} className="h-12 w-auto shrink-0 opacity-90 sm:h-16" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6">
        {counts.giftLeft > 0 && (
          <div className="mb-6 flex items-center gap-4 rounded-2xl bg-gradient-to-r from-wears-black to-wears-espresso p-5 text-wears-cream">
            <div className="text-center">
              <p className="text-5xl font-extrabold leading-none text-wears-tan">{counts.giftLeft}</p>
              <p className="text-xs text-wears-sand/70">cupos</p>
            </div>
            <div>
              <p className="text-lg font-bold">Campaña Primeros {WELCOME_GIFT_LIMIT}</p>
              <p className="text-sm text-wears-sand/80">
                Los primeros {WELCOME_GIFT_LIMIT} tripulantes reciben {WELCOME_GIFT_MILES} millas de regalo. Con tu
                primera compra subes a Marinero.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <section className="rounded-2xl border border-wears-tan/30 bg-white p-5">
            <h2 className="text-2xl font-extrabold">Únete a la tripulación</h2>
            <p className="mb-4 mt-1 text-sm text-wears-espresso/70">Tu primer granizado Grumete va por nosotros.</p>
            <RegisterForm refPhone={refDigits ? prettyPhone(refDigits) : undefined} origen={cleanSource(origen) ?? (refDigits ? "referido" : undefined)} />
          </section>
          <section id="ya-soy-tripulante" className="scroll-mt-6 rounded-2xl border border-wears-tan/30 bg-white p-5 transition focus-within:border-wears-tan focus-within:ring-4 focus-within:ring-wears-tan/40 target:border-wears-tan target:ring-4 target:ring-wears-tan/40">
            <h2 className="text-2xl font-extrabold">Ya soy tripulante</h2>
            <p className="mb-4 mt-1 text-sm text-wears-espresso/70">Escribe tu WhatsApp y mira tu rango, tus millas y tus premios.</p>
            <OpenCardForm />
          </section>
        </div>

        <h2 className="mt-10 text-3xl font-extrabold">Rangos y premios</h2>
        <p className="mb-4 mt-1 text-wears-espresso/70">Cada rango conserva los premios de los anteriores.</p>
        <CrewLadder photos={photoMap} />

        {reviews.length > 0 && (
          <>
            <h2 className="mt-10 text-3xl font-extrabold">Lo que dice la tripulación</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.map((r) => (
                <figure key={r.id} className="overflow-hidden rounded-2xl border border-wears-tan/30 bg-white">
                  {r.photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.photoUrl} alt={`Foto de ${r.member.firstName}`} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                  )}
                  <div className="p-4">
                    <p className="text-lg tracking-widest text-wears-gold" aria-label={`${r.stars} de 5 estrellas`}>
                      {"★".repeat(r.stars)}
                      <span className="text-wears-tan/30">{"★".repeat(5 - r.stars)}</span>
                    </p>
                    <blockquote className="mt-1 text-sm">{r.text}</blockquote>
                    <figcaption className="mt-2 text-xs text-wears-espresso/60">
                      {r.member.firstName} {r.member.lastName.slice(0, 1)}.
                    </figcaption>
                  </div>
                </figure>
              ))}
            </div>
          </>
        )}

        <h2 className="mt-10 text-3xl font-extrabold">Cómo funciona</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["1 milla = US$1", "Suman todas tus compras: calzado, correas, llaveros, talleres y granizados."],
            ["Tu rango dura 12 meses", "Se cuentan las millas de los últimos 12 meses. Cada rango nuevo te da otro año."],
            ["Renuévalo navegando", "Si al año no juntas las millas de tu rango, bajas 2 rangos (nunca menos de Grumete)."],
            ["Invita y ganan los dos", `Cuando tu invitado hace su primera compra, cada uno recibe ${REFERRAL_MILES} millas.`],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-wears-tan/30 bg-white p-4">
              <p className="font-bold">{t}</p>
              <p className="mt-1 text-sm text-wears-espresso/70">{d}</p>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
