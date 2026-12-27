// Tripulación Wears — reglas del programa de fidelización.
// Este archivo no toca la base de datos: lo usan tanto el servidor como las
// páginas del navegador.

export type RewardOnce = "life" | "year" | "bday";

export type CrewReward = {
  id: string;
  /** Texto corto para la tarjeta con ícono. */
  short: string;
  /** Texto completo. */
  label: string;
  /** Premio de una sola vez (se marca al entregarlo). Sin valor = beneficio permanente del rango. */
  once?: RewardOnce;
};

export type CrewRank = {
  name: string;
  miles: number;
  icon: string;
  rewards: CrewReward[];
};

export const CREW_RANKS: CrewRank[] = [
  {
    name: "Grumete",
    miles: 0,
    icon: "r0",
    rewards: [
      { id: "grumete", short: "Granizado Grumete gratis", label: "Granizado Grumete gratis", once: "life" },
      { id: "cumple", short: "Regalo de cumpleaños", label: "Regalo sorpresa en tu cumpleaños", once: "bday" },
    ],
  },
  {
    name: "Marinero",
    miles: 40,
    icon: "r1",
    rewards: [{ id: "laser", short: "Grabado láser gratis", label: "Grabado láser gratis en tus compras" }],
  },
  {
    name: "Timonel",
    miles: 150,
    icon: "r2",
    rewards: [{ id: "taller", short: "20% en talleres", label: "20% de descuento en talleres de confección" }],
  },
  {
    name: "Contramaestre",
    miles: 300,
    icon: "r3",
    rewards: [
      { id: "llavero", short: "Llavero personalizado", label: "Llavero Classic Wears personalizado, gratis", once: "life" },
    ],
  },
  {
    name: "Oficial",
    miles: 500,
    icon: "r4",
    rewards: [
      { id: "delivery", short: "Delivery gratis", label: "Delivery y envíos gratis" },
      { id: "preventa", short: "Preventa de lanzamientos", label: "Invitación a lanzamientos con preventa" },
    ],
  },
  {
    name: "Primer Oficial",
    miles: 700,
    icon: "r5",
    rewards: [
      { id: "p50", short: "50% en 1 producto", label: "50% de descuento en 1 producto Wears (1 vez al año)", once: "year" },
    ],
  },
  {
    name: "Capitán",
    miles: 1000,
    icon: "r6",
    rewards: [
      { id: "eventos", short: "Eventos con +1", label: "Eventos exclusivos con +1" },
      { id: "tarjetero", short: "Tarjetero Capitán", label: "Tarjetero Capitán con tu nombre y número de registro", once: "life" },
      { id: "medida", short: "Producto a tu medida", label: "Un producto a tu medida: calzado, billetera o cartera" },
    ],
  },
];

export const ALL_REWARDS: CrewReward[] = CREW_RANKS.flatMap((r) => r.rewards);
export const REWARD_BY_ID: Record<string, CrewReward> = Object.fromEntries(ALL_REWARDS.map((r) => [r.id, r]));

/** Campaña Primeros 100: millas de regalo al registrarse. */
export const WELCOME_GIFT_LIMIT = 100;
export const WELCOME_GIFT_MILES = 30;
/** Referidos: millas para cada uno cuando el invitado hace su primera compra. */
export const REFERRAL_MILES = 20;

export const DAY_MS = 864e5;
export const YEAR_MS = 365 * DAY_MS;

export type MilesLike = { miles: number; createdAt: Date | string };

const t = (d: Date | string) => new Date(d).getTime();

/** Millas de los 12 meses que terminan en `end`. */
export function milesInYear(entries: MilesLike[], end: Date): number {
  const e = end.getTime();
  return entries.reduce((s, x) => {
    const at = t(x.createdAt);
    return at <= e && at > e - YEAR_MS ? s + x.miles : s;
  }, 0);
}

export function levelForMiles(miles: number): number {
  let lvl = 0;
  CREW_RANKS.forEach((r, i) => {
    if (miles >= r.miles) lvl = i;
  });
  return lvl;
}

export type CrewStatus = { level: number; until: Date; yearMiles: number };

/**
 * Rango vigente: el rango dura 12 meses; al vencer se renueva si juntó las
 * millas de su rango y, si no, baja 2 rangos (nunca menos de Grumete).
 * Subir de rango da otro año completo.
 */
export function crewStatus(
  member: { level: number; levelUntil: Date | string },
  entries: MilesLike[],
  now = new Date()
): CrewStatus {
  let level = member.level;
  let until = new Date(member.levelUntil);
  while (now.getTime() > until.getTime()) {
    const ym = milesInYear(entries, until);
    level = ym >= CREW_RANKS[level].miles ? level : Math.max(0, level - 2);
    until = new Date(until.getTime() + YEAR_MS);
  }
  const yearMiles = milesInYear(entries, now);
  const earned = levelForMiles(yearMiles);
  if (earned > level) {
    level = earned;
    until = new Date(now.getTime() + YEAR_MS);
  }
  return { level, until, yearMiles };
}

export function rewardsUpTo(level: number): CrewReward[] {
  return CREW_RANKS.slice(0, level + 1).flatMap((r) => r.rewards);
}

function caracasParts(d: Date) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Caracas", year: "numeric", month: "numeric" });
  const parts = Object.fromEntries(f.formatToParts(d).map((p) => [p.type, p.value]));
  return { year: Number(parts.year), month: Number(parts.month) };
}

/**
 * ¿El premio de una sola vez está disponible para entregar? Devuelve null si
 * es un beneficio permanente del rango (siempre activo).
 */
export function rewardAvailable(
  reward: CrewReward,
  birthday: string | null,
  deliveries: { rewardId: string; deliveredAt: Date | string }[],
  now = new Date()
): boolean | null {
  if (!reward.once) return null;
  const mine = deliveries.filter((d) => d.rewardId === reward.id);
  if (reward.once === "life") return mine.length === 0;
  if (reward.once === "year") return !mine.some((d) => now.getTime() - t(d.deliveredAt) < YEAR_MS);
  // Cumpleaños: en su mes, una vez por año.
  if (!birthday) return false;
  const nowP = caracasParts(now);
  if (Number(birthday.slice(0, 2)) !== nowP.month) return false;
  return !mine.some((d) => caracasParts(new Date(d.deliveredAt)).year === nowP.year);
}

export function isBirthdayMonth(birthday: string | null, now = new Date()) {
  return !!birthday && Number(birthday.slice(0, 2)) === caracasParts(now).month;
}

/** 0414-123.45.67 / +58 414… / 4141234567 → 584141234567 */
export function normalizePhone(raw: string): string {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("580")) d = "58" + d.slice(3); // +58 0414… → 58414…
  if (d.startsWith("0")) d = "58" + d.slice(1);
  else if (d.length === 10 && d.startsWith("4")) d = "58" + d;
  return d;
}

/** Venezuela: 58 + 10 dígitos (móvil 4xx o fijo 2xx). Otros países: 11 a 15 dígitos. */
export function isValidPhone(phone: string) {
  if (phone.startsWith("58")) return /^58[24]\d{9}$/.test(phone);
  return /^\d{11,15}$/.test(phone);
}

export function prettyPhone(phone: string) {
  return phone.startsWith("58") && phone.length === 12
    ? `0${phone.slice(2, 5)} ${phone.slice(5, 8)} ${phone.slice(8)}`
    : `+${phone}`;
}

export function crewNumber(n: number) {
  return `Nº ${String(n).padStart(3, "0")}`;
}

export function waLink(phone: string | null, text: string) {
  return `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;
}

export const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export function birthdayLabel(b: string | null) {
  if (!b) return null;
  return `${Number(b.slice(3, 5))} de ${MONTHS[Number(b.slice(0, 2)) - 1] ?? ""}`;
}
