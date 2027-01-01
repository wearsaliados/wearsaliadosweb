import "server-only";
import { prisma } from "@/lib/prisma";
import { startOfVenezuelaDay } from "@/lib/inventory";

const SINGLETON_ID = "singleton";
const BCV_API_URL = "https://ve.dolarapi.com/v1/dolares/oficial";
const FETCH_TIMEOUT_MS = 5000;

export type EffectiveRate = {
  rate: number;
  source: "manual" | "bcv" | "bcv_stale";
  bcvFetchedAt: Date | null;
};

async function fetchBcvRate(): Promise<number | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(BCV_API_URL, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      promedio?: number;
      compra?: number;
      venta?: number;
    };
    if (typeof data.promedio === "number" && data.promedio > 0) return data.promedio;
    if (typeof data.compra === "number" && typeof data.venta === "number") {
      return (data.compra + data.venta) / 2;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Tasa vigente para convertir bolívares a dólares en las cajas: la tasa
 * manual que coloque el administrador tiene prioridad; si no hay ninguna,
 * se usa la tasa oficial BCV del día (se busca una vez al día y se guarda en
 * caché; si falla la consulta se usa la última que se haya logrado obtener).
 */
export async function getEffectiveRate(): Promise<EffectiveRate | null> {
  const existing = await prisma.exchangeRate.findUnique({ where: { id: SINGLETON_ID } });

  if (existing?.manualRate) {
    return { rate: existing.manualRate, source: "manual", bcvFetchedAt: existing.bcvFetchedAt };
  }

  const fetchedToday =
    existing?.bcvFetchedAt && existing.bcvFetchedAt >= startOfVenezuelaDay();
  if (fetchedToday && existing?.bcvRate) {
    return { rate: existing.bcvRate, source: "bcv", bcvFetchedAt: existing.bcvFetchedAt };
  }

  const fresh = await fetchBcvRate();
  if (fresh) {
    const updated = await prisma.exchangeRate.upsert({
      where: { id: SINGLETON_ID },
      update: { bcvRate: fresh, bcvFetchedAt: new Date() },
      create: { id: SINGLETON_ID, bcvRate: fresh, bcvFetchedAt: new Date() },
    });
    return { rate: fresh, source: "bcv", bcvFetchedAt: updated.bcvFetchedAt };
  }

  if (existing?.bcvRate) {
    return { rate: existing.bcvRate, source: "bcv_stale", bcvFetchedAt: existing.bcvFetchedAt };
  }

  return null;
}

/** Guarda (o quita, con null) la tasa manual que coloca el administrador. */
export async function setManualRate(rate: number | null) {
  return prisma.exchangeRate.upsert({
    where: { id: SINGLETON_ID },
    update: { manualRate: rate },
    create: { id: SINGLETON_ID, manualRate: rate },
  });
}

export async function getRateSettings() {
  return prisma.exchangeRate.findUnique({ where: { id: SINGLETON_ID } });
}
