import { formatUSD } from "@/lib/inventory";
import type { SellerCommissionSummary } from "@/lib/seller-commissions";

/** Bloque de "cuánto se le debe a cada vendedor", compartido entre /cajero, /cajero/caja y /admin/vendedores. */
export default function SellerCommissionsSummary({ summary }: { summary: SellerCommissionSummary }) {
  return (
    <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
      <h2 className="mb-1 font-semibold text-wears-black">Comisiones de vendedores</h2>
      <p className="mb-3 text-sm text-wears-espresso/60">
        Lo que se le debe a cada vendedor por las ventas marcadas con comisión, menos lo que ya se
        le pagó.
      </p>
      <div className="mb-4 rounded-lg border border-wears-gold/40 bg-wears-gold/5 p-3">
        <p className="text-xs text-wears-espresso/60">Pendiente de pago (todos)</p>
        <p className="text-lg font-semibold text-amber-700">{formatUSD(summary.totalPending)}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
              <th className="py-2 pr-4">Vendedor</th>
              <th className="py-2 pr-4">Pendiente de pago</th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((r) => (
              <tr key={r.id} className="border-b border-wears-tan/10">
                <td className="py-2 pr-4">
                  {r.name}
                  {!r.active && <span className="ml-1 text-xs text-wears-espresso/40">(inactivo)</span>}
                </td>
                <td className="py-2 pr-4 font-medium text-amber-700">{formatUSD(r.pending)}</td>
              </tr>
            ))}
            {summary.rows.length === 0 && (
              <tr>
                <td colSpan={2} className="py-4 text-center text-wears-espresso/50">
                  Aún no hay vendedores registrados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
