import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatUSD, formatDate } from "@/lib/inventory";
import { getSellerCommissionSummary } from "@/lib/seller-commissions";
import { toggleSellerActive, markSellerFullyPaid } from "../actions";
import OpeningBalanceForm from "./opening-balance-form";
import ReassignSaleForm from "./reassign-sale-form";

export default async function SellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const seller = await prisma.seller.findUnique({ where: { id } });
  if (!seller) notFound();

  const [sales, summary, allSellers] = await Promise.all([
    prisma.sale.findMany({
      where: { sellerId: id },
      include: { product: true, location: true },
      orderBy: { saleDate: "desc" },
      take: 50,
    }),
    getSellerCommissionSummary(),
    prisma.seller.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  const totalPending = summary.rows.find((r) => r.id === id)?.pending ?? seller.openingBalance;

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
        <h2 className="mb-1 font-semibold text-wears-black">Pendiente de pago</h2>
        <p className="mb-3 text-2xl font-bold text-amber-700">{formatUSD(totalPending)}</p>
        <p className="mb-3 text-xs text-wears-espresso/60">
          Saldo ajustado a mano más las ventas marcadas con comisión desde que se dejó ese saldo.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <OpeningBalanceForm sellerId={seller.id} openingBalance={seller.openingBalance} />
          <form action={markSellerFullyPaid.bind(null, seller.id)}>
            <button
              type="submit"
              className="rounded-full border border-emerald-300 bg-emerald-50 px-4 py-1.5 text-sm text-emerald-700 hover:bg-emerald-100"
            >
              Ya le pagué todo (reiniciar en $0)
            </button>
          </form>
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
                <th className="py-2 pr-4">¿Vendedor equivocado?</th>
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
                  <td className="py-2 pr-4">
                    <ReassignSaleForm saleId={s.id} currentSellerId={seller.id} sellers={allSellers} />
                  </td>
                </tr>
              ))}
              {sales.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-wears-espresso/50">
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
