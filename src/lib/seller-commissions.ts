import "server-only";
import { prisma } from "@/lib/prisma";

export type SellerCommissionRow = {
  id: string;
  name: string;
  active: boolean;
  count: number;
  pending: number;
};

export type SellerCommissionSummary = {
  rows: SellerCommissionRow[];
  totalPending: number;
};

/**
 * Resumen de comisiones de vendedores de piso: cuánto se le debe a cada uno
 * ahora mismo. Lo pendiente de un vendedor es su saldo ajustado a mano
 * (`openingBalance`) más la comisión de las ventas marcadas desde
 * `pendingSince` en adelante (todo lo de antes de esa fecha se considera ya
 * saldado). Así, una venta nueva siempre se suma de una vez, sin depender
 * de si el mes ya se marcó pagado o no.
 */
export async function getSellerCommissionSummary(): Promise<SellerCommissionSummary> {
  const [sellers, sales] = await Promise.all([
    prisma.seller.findMany({ orderBy: { name: "asc" } }),
    prisma.sale.findMany({
      where: { sellerId: { not: null } },
      select: { sellerId: true, saleDate: true, sellerCommission: true },
    }),
  ]);

  const pendingSinceById = new Map(sellers.map((s) => [s.id, s.pendingSince]));
  const sinceBySeller = new Map<string, number>();
  const countBySeller = new Map<string, number>();

  for (const s of sales) {
    const sellerId = s.sellerId;
    if (!sellerId) continue;
    countBySeller.set(sellerId, (countBySeller.get(sellerId) ?? 0) + 1);

    const cutoff = pendingSinceById.get(sellerId);
    if (cutoff && s.saleDate >= cutoff) {
      sinceBySeller.set(sellerId, (sinceBySeller.get(sellerId) ?? 0) + s.sellerCommission);
    }
  }

  const rows: SellerCommissionRow[] = sellers.map((seller) => ({
    id: seller.id,
    name: seller.name,
    active: seller.active,
    count: countBySeller.get(seller.id) ?? 0,
    pending: seller.openingBalance + (sinceBySeller.get(seller.id) ?? 0),
  }));

  return {
    rows,
    totalPending: rows.reduce((s, r) => s + r.pending, 0),
  };
}
