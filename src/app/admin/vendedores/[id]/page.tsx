import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatUSD, formatDate, venezuelaMonthKey, formatMonthKey } from "@/lib/inventory";
import { toggleSellerActive } from "../actions";
import MarkPaidForm from "./mark-paid-form";
import OpeningBalanceForm from "./opening-balance-form";

export default async function SellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const seller = await prisma.seller.findUnique({ where: { id } });
  if (!seller) notFound();

  const [sales, allSales, payments] = await Promise.all([
    prisma.sale.findMany({
      where: { sellerId: id },
      include: { product: true, location: true },
      orderBy: { saleDate: "desc" },
      take: 50,
    }),
    // Sin límite: las "Ventas recientes" de abajo sí se recortan a 50, pero
    // la comisión acumulada por mes debe contar TODAS las ventas, si no los
    // meses más viejos desaparecen de la lista en vez de verse "Pendiente".
    prisma.sale.findMany({
      where: { sellerId: id },
      select: { saleDate: true, sellerCommission: true },
    }),
    prisma.sellerCommissionPayment.findMany({ where: { sellerId: id } }),
  ]);

  const paidByMonth = new Map(payments.map((p) => [p.month, p.amount]));
  const accruedByMonth = new Map<string, number>();
  for (const s of allSales) {
    const key = venezuelaMonthKey(s.saleDate);
    accruedByMonth.set(key, (accruedByMonth.get(key) ?? 0) + s.sellerCommission);
  }
  const months = [...new Set([...accruedByMonth.keys(), ...paidByMonth.keys()])].sort((a, b) =>
    b.localeCompare(a)
  );
  const pendingFromMonths = months.reduce((s, month) => {
    const accrued = accruedByMonth.get(month) ?? 0;
    const paid = paidByMonth.get(month) ?? 0;
    return s + Math.max(0, accrued - paid);
  }, 0);
  const totalPending = seller.openingBalance + pendingFromMonths;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-wears-black">{seller.name}</h1>
          <p className="text-sm text-wears-espresso/60">$1 de comisión por producto vendido</p>
        </div>
        <form action={toggleSellerActive.bind(null, seller.id, !seller.active)}>
          <button
            className={`rounded-full border px-4 py-1.5 text-sm ${
              seller.active
                ? "border-red-300 text-red-600 hover:bg-red-50"
                : "border-emerald-300 text-emerald-600 hover:bg-emerald-50"
            }`}
          >
            {seller.active ? "Desactivar vendedor" : "Activar vendedor"}
          </button>
        </form>
      </div>

      <section className="rounded-xl border border-wears-gold/40 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-wears-black">Saldo pendiente de pago</h2>
        <p className="mb-3 text-2xl font-bold text-amber-700">{formatUSD(totalPending)}</p>
        <p className="mb-3 text-xs text-wears-espresso/60">
          Incluye el saldo ajustado a mano más los meses con comisión acumulada que todavía no se
          marcaron como pagados.
        </p>
        <OpeningBalanceForm sellerId={seller.id} openingBalance={seller.openingBalance} />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Comisión mensual</h2>
        {months.length === 0 && (
          <p className="text-sm text-wears-espresso/50">Aún no tiene ventas con comisión.</p>
        )}
        <div className="flex flex-col gap-3">
          {months.map((month) => {
            const accrued = accruedByMonth.get(month) ?? 0;
            const paid = paidByMonth.get(month) ?? 0;
            const remaining = Math.max(0, accrued - paid);
            return (
              <div
                key={month}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-wears-tan/30 p-3"
              >
                <div>
                  <p className="font-medium text-wears-black capitalize">
                    {formatMonthKey(month)}
                  </p>
                  <p className="text-xs text-wears-espresso/60">
                    Comisión acumulada: {formatUSD(accrued)}
                    {paid > 0 && remaining > 0 && <> · Abonado: {formatUSD(paid)}</>}
                  </p>
                </div>
                {remaining <= 0 ? (
                  <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs text-emerald-700">
                    Pagada: {formatUSD(paid)}
                  </span>
                ) : (
                  <MarkPaidForm sellerId={seller.id} month={month} amount={accrued} />
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Ventas recientes</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                <th className="py-2 pr-4">Fecha</th>
                <th className="py-2 pr-4">Ubicación</th>
                <th className="py-2 pr-4">Producto</th>
                <th className="py-2 pr-4">Cantidad</th>
                <th className="py-2 pr-4">Comisión</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id} className="border-b border-wears-tan/10">
                  <td className="py-2 pr-4 text-wears-espresso/70">{formatDate(s.saleDate)}</td>
                  <td className="py-2 pr-4">{s.location.name}</td>
                  <td className="py-2 pr-4">{s.product.name}</td>
                  <td className="py-2 pr-4">{s.quantity}</td>
                  <td className="py-2 pr-4 text-emerald-600">{formatUSD(s.sellerCommission)}</td>
                </tr>
              ))}
              {sales.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-wears-espresso/50">
                    Aún no ha registrado ventas.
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
