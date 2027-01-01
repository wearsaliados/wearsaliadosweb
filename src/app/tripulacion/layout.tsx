import type { Metadata } from "next";
import WearsAnchorLogo from "@/components/wears-logo";

const description =
  "El programa de fidelización de Wears: cada US$1 en Wears es 1 milla. Sube de rango, de Grumete a Capitán, y desbloquea premios.";

export const metadata: Metadata = {
  metadataBase: new URL(new URL(process.env.CREW_PUBLIC_URL || "https://cueroswearsclub.store").origin),
  title: "Tripulación Wears — Cueros Wears Club",
  description,
  openGraph: {
    title: "Tripulación Wears ⚓",
    description,
    siteName: "Cueros Wears Club",
    locale: "es_VE",
    type: "website",
  },
};

export default function TripulacionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-wears-cream text-wears-black">
      {children}
      <footer className="mt-auto bg-wears-black px-4 py-8 text-center text-sm text-wears-sand/70">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-2">
          <WearsAnchorLogo className="h-8 w-8" />
          <p>Cueros Wears Club · CC Millennium Mall, Caracas</p>
          <p>
            <a className="underline" href="https://instagram.com/cueroswears" target="_blank" rel="noopener noreferrer">
              @cueroswears
            </a>{" "}
            en Instagram y TikTok
          </p>
          <a
            href="https://cueroswears.com"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-[44px] items-center rounded-full border border-wears-tan/50 px-5 font-semibold text-wears-tan hover:bg-wears-tan/10"
          >
            Compra en Cueroswears.com
          </a>
        </div>
      </footer>
    </div>
  );
}
