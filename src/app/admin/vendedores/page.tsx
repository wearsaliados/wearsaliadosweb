import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatUSD } from "@/lib/inventory";
import { getSellerCommissionSummary } from "@/lib/seller-commissions";
import SellerForm from "./seller-form";

export default async function VendedoresPage() {
  await requireAdmin();

  const { rows, totalToday, totalPending } = await getSellerCommissionSummary();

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
        <h2 className="mb-3 font-semibold text-wears-black">Comisiones de todos los vendedores</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-wears-tan/30 p-3">
            <p className="text-xs text-wears-espresso/60">Comisión de hoy</p>
            <p className="text-lg font-semibold text-emerald-600">{formatUSD(totalToday)}</p>
          </div>
          <div className="rounded-lg border border-wears-tan/30 p-3">
            <p className="text-xs text-wears-espresso/60">Pendiente de pago (todos los meses)</p>
            <p className="text-lg font-semibold text-amber-700">{formatUSD(totalPending)}</p>
          </div>
        </div>
      </section>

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
              <div className="mt-2 flex justify-between text-xs">
                <span className="text-wears-espresso/70">Hoy: {formatUSD(s.today)}</span>
                <span className="font-medium text-amber-700">Pendiente: {formatUSD(s.pending)}</span>
              </div>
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
