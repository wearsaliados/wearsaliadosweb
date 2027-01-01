// Íconos de la Tripulación Wears: insignias de rango (r0…r6) y premios.
const PATHS: Record<string, React.ReactNode> = {
  grumete: (
    <>
      <path d="M6 8h12l-1.5 12.4a1 1 0 0 1-1 .9h-7a1 1 0 0 1-1-.9L6 8z" />
      <path d="M4.5 8h15" />
      <path d="M12 8l3-5.5" />
      <path d="M7.4 13h9.2" />
    </>
  ),
  cumple: (
    <>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v8.5h14V12" />
      <path d="M12 8v12.5" />
      <path d="M12 8C10.5 5 7 4 6.5 6S9 8 12 8zM12 8c1.5-3 5-4 5.5-2S15 8 12 8z" />
    </>
  ),
  laser: (
    <>
      <rect x="8" y="2.5" width="8" height="5" rx="1" />
      <path d="M12 7.5v7.5" />
      <path d="M8.5 13.5 10 15M15.5 13.5 14 15M12 16.6v1.4" />
      <path d="M3 20.5h18" />
    </>
  ),
  taller: (
    <>
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="M7.8 16.2 17 3.5M16.2 16.2 7 3.5" />
    </>
  ),
  llavero: (
    <>
      <circle cx="7.5" cy="8.5" r="4.5" />
      <circle cx="7.5" cy="8.5" r="1.5" />
      <path d="M10.7 11.7 20.5 21.5" />
      <path d="M16 17.2l2.2-2.2M18.4 19.6l2.2-2.2" />
    </>
  ),
  delivery: (
    <>
      <path d="M2.5 6.5h11v10h-11z" />
      <path d="M13.5 10h4l3 3.5v3h-7" />
      <circle cx="6.5" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </>
  ),
  preventa: (
    <>
      <path d="M3 7.5h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" />
      <path d="m12 9.4.9 1.9 2.1.3-1.5 1.4.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.4 2.1-.3z" />
    </>
  ),
  p50: (
    <>
      <path d="M3 12.5V4h8.5L21 13.5 13.5 21z" />
      <circle cx="7.5" cy="8" r="1.2" />
      <path d="m10.5 16.5 5-5" />
      <circle cx="11.3" cy="12.3" r=".8" />
      <circle cx="14.8" cy="15.8" r=".8" />
    </>
  ),
  eventos: (
    <>
      <path d="M5 3h5l-.5 5a2 2 0 0 1-4 0z" />
      <path d="M7.5 10v8.5M5 18.5h5" />
      <path d="M14 3h5l-.5 5a2 2 0 0 1-4 0z" />
      <path d="M16.5 10v8.5M14 18.5h5" />
    </>
  ),
  tarjetero: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10.5h18" />
      <path d="M7 15h5" />
    </>
  ),
  medida: (
    <>
      <path d="M3 17V9.5l3-1 2 3 4 1.5 6 1.5a3 3 0 0 1 3 3v1H3z" />
      <path d="M3 20h18" />
      <path d="M10.5 12.8l1-1.5M13.5 13.8l1-1.5" />
    </>
  ),
  r0: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 4v4.5M12 15.5V20M4 12h4.5M15.5 12H20" />
    </>
  ),
  r1: (
    <>
      <circle cx="12" cy="4.8" r="2" />
      <path d="M12 6.8V20.5" />
      <path d="M8 10h8" />
      <path d="M4.5 13a7.5 7.5 0 0 0 15 0" />
    </>
  ),
  r2: (
    <>
      <circle cx="12" cy="12" r="6.5" />
      <circle cx="12" cy="12" r="1.8" />
      <path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3 5.3 18.7" />
    </>
  ),
  r3: (
    <>
      <path d="M5.5 21.5V2.5" />
      <path d="M5.5 3.5h13l-3 4 3 4h-13" />
    </>
  ),
  r4: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2" />
    </>
  ),
  r5: (
    <>
      <path d="m3 14.5 12.5-7 2 3.5L5 18z" />
      <path d="m15.5 7.5 3-1.6 2 3.5-3 1.6" />
      <path d="M10 15.5l-2.2 6M10 15.5l3 6" />
    </>
  ),
  r6: (
    <>
      <path d="M3 13c0-4 4-7.5 9-7.5S21 9 21 13z" />
      <path d="M3 13h18v2.6H3z" />
      <path d="M6 15.6c1 2 3 2.6 6 2.6s5-.6 6-2.6" />
      <circle cx="12" cy="9.6" r="1.3" />
    </>
  ),
};

export function CrewIcon({ id, className = "h-6 w-6", strokeWidth = 1.7 }: { id: string; className?: string; strokeWidth?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {PATHS[id]}
    </svg>
  );
}

/** Insignia dorada de un rango. */
export function RankBadge({ icon, size = "md", dim = false }: { icon: string; size?: "sm" | "md" | "lg"; dim?: boolean }) {
  const box = size === "lg" ? "h-16 w-16" : size === "sm" ? "h-9 w-9" : "h-14 w-14";
  const ic = size === "lg" ? "h-9 w-9" : size === "sm" ? "h-5 w-5" : "h-8 w-8";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full ${box} ${
        dim
          ? "bg-wears-sand text-wears-black/35"
          : "bg-[radial-gradient(circle_at_35%_30%,#F1D58A,#B8892E)] text-wears-black shadow-[0_0_0_3px_rgba(217,180,95,.25)]"
      }`}
    >
      <CrewIcon id={icon} className={ic} strokeWidth={2} />
    </span>
  );
}

/** Tarjeta de un premio: foto real si existe, si no su ícono. */
export function RewardTile({
  id,
  label,
  photoUrl,
  children,
}: {
  id: string;
  label: string;
  photoUrl?: string | null;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-wears-tan/30 bg-gradient-to-br from-[#FBF3DF] to-[#F0DDB0] text-wears-gold">
        {photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <CrewIcon id={id} className="h-1/2 w-1/2" strokeWidth={1.5} />
        )}
      </span>
      <span className="text-sm font-medium leading-tight text-wears-black">{label}</span>
      {children}
    </div>
  );
}
