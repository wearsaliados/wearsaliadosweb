import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatUSD, formatDateTime, startOfVenezuelaDay } from "@/lib/inventory";
import { getSellerCommissionSummary } from "@/lib/seller-commissions";
import SellerForm from "./seller-form";
import ReassignSaleForm from "./[id]/reassign-sale-form";

export default async function VendedoresPage() {
  await requireAdmin();

  const [{ rows, totalPending }, unassignedSales, activeSellers] = await Promise.all([
    getSellerCommissionSummary(),
    prisma.sale.findMany({
      where: {
        sellerId: null,
        allyId: null,
        saleDate: { gte: startOfVenezuelaDay() },
      },
      include: { product: true, location: true },
      orderBy: { saleDate: "desc" },
    }),
    prisma.seller.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-wears-black">Vendedores</h1>
        <p className="text-sm text-wears-espresso/60">
          Personas que atienden al cliente en piso (distinto del cajero que registra la venta).
          Ganan $1 por producto vendido cuando el cajero marca la venta con comisión y elige quién
          la hizo.
        </p>
      </div>

      <section className="rounded-xl border border-wears-gold/40 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-wears-black">Pendiente de pago (todos los vendedores)</h2>
        <p className="text-2xl font-bold text-amber-700">{formatUSD(totalPending)}</p>
      </section>

      {unassignedSales.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50/40 p-5 shadow-sm">
          <h2 className="mb-1 font-semibold text-wears-black">
            Ventas de hoy sin vendedor marcado ({unassignedSales.length})
          </h2>
          <p className="mb-3 text-xs text-wears-espresso/60">
            Al cajero se le pudo haber olvidado marcar la comisión. Elige quién la vendió para que
            se le sume.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-amber-200 text-left text-wears-espresso/60">
                  <th className="py-2 pr-4">Hora</th>
                  <th className="py-2 pr-4">Ubicación</th>
                  <th className="py-2 pr-4">Producto</th>
                  <th className="py-2 pr-4">Cantidad</th>
                  <th className="py-2 pr-4">Asignar vendedor</th>
                </tr>
              </thead>
              <tbody>
                {unassignedSales.map((s) => (
                  <tr key={s.id} className="border-b border-amber-100">
                    <td className="py-2 pr-4 text-wears-espresso/70">{formatDateTime(s.saleDate)}</td>
                    <td className="py-2 pr-4">{s.location.name}</td>
                    <td className="py-2 pr-4">{s.product.name}</td>
                    <td className="py-2 pr-4">{s.quantity}</td>
                    <td className="py-2 pr-4">
                      <ReassignSaleForm saleId={s.id} currentSellerId="" sellers={activeSellers} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Nuevo vendedor</h2>
        <SellerForm />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">
          Vendedores registrados ({rows.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((s) => (
            <Link
              key={s.id}
              href={`/admin/vendedores/${s.id}`}
              className="rounded-lg border border-wears-tan/30 p-4 transition hover:border-wears-gold hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <p className="font-medium text-wears-black">{s.name}</p>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    s.active ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {s.active ? "Activo" : "Inactivo"}
                </span>
              </div>
              <p className="mt-1 text-xs text-wears-espresso/60">{s.count} productos vendidos</p>
              <p className="mt-2 text-sm font-medium text-amber-700">
                Pendiente de pago: {formatUSD(s.pending)}
              </p>
            </Link>
          ))}
          {rows.length === 0 && (
            <p className="text-sm text-wears-espresso/50">Aún no hay vendedores registrados.</p>
          )}
        </div>
      </section>
    </div>
  );
}
