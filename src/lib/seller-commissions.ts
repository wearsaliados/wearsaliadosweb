import "server-only";
import { prisma } from "@/lib/prisma";
import { startOfVenezuelaDay, venezuelaMonthKey } from "@/lib/inventory";

export type SellerCommissionRow = {
  id: string;
  name: string;
  active: boolean;
  count: number;
  today: number;
  /** Saldo pendiente ajustado a mano (ej. al arrancar el control), incluido en `pending`. */
  openingBalance: number;
  pending: number;
  lifetimeAccrued: number;
  lifetimePaid: number;
};

export type SellerCommissionSummary = {
  rows: SellerCommissionRow[];
  totalToday: number;
  totalPending: number;
};

/**
 * Resumen de comisiones de vendedores de piso: cuánto lleva cada uno hoy,
 * cuánto le queda pendiente de pago y su histórico. Lo pendiente de un mes
 * es lo acumulado en ese mes menos lo que ya se marcó como pagado de ese
 * mismo mes (nunca negativo) — así, si se marca un mes como pagado y
 * después se registran más ventas ese mismo mes, el excedente vuelve a
 * contar como pendiente en vez de quedar "tapado" para siempre.
 */
export async function getSellerCommissionSummary(): Promise<SellerCommissionSummary> {
  const [sellers, sales, payments] = await Promise.all([
    prisma.seller.findMany({ orderBy: { name: "asc" } }),
    prisma.sale.findMany({
      where: { sellerId: { not: null } },
      select: { sellerId: true, saleDate: true, sellerCommission: true },
    }),
    prisma.sellerCommissionPayment.findMany(),
  ]);

  const today = startOfVenezuelaDay();
  const accruedByMonth = new Map<string, Map<string, number>>();
  const todayBySeller = new Map<string, number>();
  const lifetimeBySeller = new Map<string, number>();
  const countBySeller = new Map<string, number>();

  for (const s of sales) {
    const sellerId = s.sellerId;
    if (!sellerId) continue;
    const monthKey = venezuelaMonthKey(s.saleDate);
    if (!accruedByMonth.has(sellerId)) accruedByMonth.set(sellerId, new Map());
    const perMonth = accruedByMonth.get(sellerId)!;
    perMonth.set(monthKey, (perMonth.get(monthKey) ?? 0) + s.sellerCommission);

    lifetimeBySeller.set(sellerId, (lifetimeBySeller.get(sellerId) ?? 0) + s.sellerCommission);
    countBySeller.set(sellerId, (countBySeller.get(sellerId) ?? 0) + 1);

    if (s.saleDate >= today) {
      todayBySeller.set(sellerId, (todayBySeller.get(sellerId) ?? 0) + s.sellerCommission);
    }
  }

  const paidByKey = new Map(payments.map((p) => [`${p.sellerId}:${p.month}`, p.amount]));
  const paidLifetimeBySeller = new Map<string, number>();
  for (const p of payments) {
    paidLifetimeBySeller.set(p.sellerId, (paidLifetimeBySeller.get(p.sellerId) ?? 0) + p.amount);
  }

  const rows: SellerCommissionRow[] = sellers.map((seller) => {
    const perMonth = accruedByMonth.get(seller.id) ?? new Map<string, number>();
    let pending = seller.openingBalance;
    for (const [month, amount] of perMonth) {
      const paid = paidByKey.get(`${seller.id}:${month}`) ?? 0;
      pending += Math.max(0, amount - paid);
    }
    return {
      id: seller.id,
      name: seller.name,
      active: seller.active,
      count: countBySeller.get(seller.id) ?? 0,
      today: todayBySeller.get(seller.id) ?? 0,
      openingBalance: seller.openingBalance,
      pending,
      lifetimeAccrued: lifetimeBySeller.get(seller.id) ?? 0,
      lifetimePaid: paidLifetimeBySeller.get(seller.id) ?? 0,
    };
  });

  return {
    rows,
    totalToday: rows.reduce((s, r) => s + r.today, 0),
    totalPending: rows.reduce((s, r) => s + r.pending, 0),
  };
}
