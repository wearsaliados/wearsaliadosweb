import { requireCashier } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatUSD, formatVES, formatDateTime, venezuelaMonthKey, formatMonthKey } from "@/lib/inventory";
import { getPaymentBreakdown } from "@/lib/sale-payments";
import { getSellerCommissionSummary } from "@/lib/seller-commissions";
import CloseRegisterButton from "./close-register-button";

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  EFECTIVO: "Efectivo",
  BOLIVARES: "Bolívares",
  USDT: "USDT",
  BANESCO_PANAMA: "Banesco Panamá",
};

const BOLIVAR_TYPE_LABEL: Record<string, string> = {
  PUNTO_DE_VENTA: "Punto de venta",
  PAGO_MOVIL: "Pago móvil",
};

const TYPE_LABEL: Record<string, string> = { GASTO: "Gasto", INVERSION: "Inversión" };

export default async function CajeroCajaPage() {
  const session = await requireCashier();

  const [pendingSales, pendingExpenses, closings, allSales, payments, sellerSummary] = await Promise.all([
    prisma.sale.findMany({
      where: { createdByUserId: session.userId, cashClosingId: null },
      include: { product: true, location: true },
      orderBy: { saleDate: "asc" },
    }),
    prisma.cashExpense.findMany({
      where: { cashierUserId: session.userId, cashClosingId: null },
      orderBy: { createdAt: "asc" },
    }),
    prisma.cashClosing.findMany({
      where: { cashierUserId: session.userId },
      orderBy: { closedAt: "desc" },
      take: 20,
    }),
    prisma.sale.findMany({
      where: { createdByUserId: session.userId, commissionEligible: true },
      select: { saleDate: true, commissionAmount: true },
    }),
    prisma.commissionPayment.findMany({ where: { cashierUserId: session.userId } }),
    getSellerCommissionSummary(),
  ]);

  const totalUSD = pendingSales.reduce((s, sale) => s + sale.quantity * sale.unitPrice, 0);
  const expenseTotal = pendingExpenses.reduce((s, e) => s + e.amountUSD, 0);
  const expensesByMethod = new Map<string, number>();
  for (const e of pendingExpenses) {
    expensesByMethod.set(e.paymentMethod, (expensesByMethod.get(e.paymentMethod) ?? 0) + e.amountUSD);
  }
  const { totalByMethod, labelByGroupId } = await getPaymentBreakdown(
    pendingSales,
    (method) => PAYMENT_METHOD_LABEL[method] ?? method
  );

  const paidByMonth = new Map(payments.map((p) => [p.month, p.amount]));
  const accruedByMonth = new Map<string, number>();
  for (const s of allSales) {
    const key = venezuelaMonthKey(s.saleDate);
    accruedByMonth.set(key, (accruedByMonth.get(key) ?? 0) + s.commissionAmount);
  }
  const months = [...accruedByMonth.keys()].sort((a, b) => b.localeCompare(a));

  const methodKeys = [...new Set([...Object.keys(totalByMethod), ...expensesByMethod.keys()])];
  const netTotal = totalUSD - expenseTotal;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-wears-black">Cerrar caja</h1>
        <p className="text-sm text-wears-espresso/60">
          Al cerrar caja se envía un reporte con las ventas nuevas desde el
          último cierre al correo y WhatsApp del administrador. Puedes
          cerrar caja varias veces si hace falta.
        </p>
      </div>

      <section className="rounded-xl border border-wears-gold/40 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">
          Ventas pendientes de cierre ({pendingSales.length})
        </h2>
        {pendingSales.length === 0 && pendingExpenses.length === 0 ? (
          <p className="text-sm text-wears-espresso/50">
            No hay ventas ni gastos nuevos desde el último cierre.
          </p>
        ) : (
          <>
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-wears-tan/30 p-3">
                <p className="text-xs text-wears-espresso/60">Ventas</p>
                <p className="text-lg font-semibold text-emerald-600">{formatUSD(totalUSD)}</p>
                {expenseTotal > 0 && (
                  <>
                    <p className="text-xs text-red-600">− {formatUSD(expenseTotal)} gastos</p>
                    <p className="text-sm font-semibold text-wears-black">
                      Neto: {formatUSD(netTotal)}
                    </p>
                  </>
                )}
              </div>
              {methodKeys.map((method) => {
                const v = totalByMethod[method];
                const exp = expensesByMethod.get(method) ?? 0;
                return (
                  <div key={method} className="rounded-lg border border-wears-tan/30 p-3">
                    <p className="text-xs text-wears-espresso/60">
                      {PAYMENT_METHOD_LABEL[method] ?? method}
                    </p>
                    <p className="text-lg font-semibold text-wears-black">
                      {formatUSD(v?.total ?? 0)}
                    </p>
                    {v && v.totalVES > 0 && (
                      <p className="text-xs text-wears-espresso/60">{formatVES(v.totalVES)}</p>
                    )}
                    {v && (
                      <p className="text-xs text-wears-espresso/50">
                        {v.count} pago{v.count === 1 ? "" : "s"}
                      </p>
                    )}
                    {v?.byBolivarType && (
                      <div className="mt-1 flex flex-col gap-0.5 border-t border-wears-tan/20 pt-1">
                        {Object.entries(v.byBolivarType).map(([type, sv]) => (
                          <p key={type} className="text-[11px] text-wears-espresso/60">
                            {BOLIVAR_TYPE_LABEL[type] ?? type}: {formatUSD(sv.total)} —{" "}
                            {formatVES(sv.totalVES)} ({sv.count})
                          </p>
                        ))}
                      </div>
                    )}
                    {exp > 0 && (
                      <p className="mt-1 border-t border-wears-tan/20 pt-1 text-xs text-red-600">
                        − {formatUSD(exp)} gastos → neto {formatUSD((v?.total ?? 0) - exp)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            {pendingSales.length > 0 && (
              <div className="mb-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                      <th className="py-2 pr-4">Producto</th>
                      <th className="py-2 pr-4">Cantidad</th>
                      <th className="py-2 pr-4">Total</th>
                      <th className="py-2 pr-4">Pago</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingSales.map((s) => (
                      <tr key={s.id} className="border-b border-wears-tan/10">
                        <td className="py-2 pr-4">
                          {s.product.name}
                          {s.isOnlineSale && (
                            <span className="ml-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                              En línea
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-4">{s.quantity}</td>
                        <td className="py-2 pr-4 text-emerald-600">
                          {formatUSD(s.quantity * s.unitPrice)}
                        </td>
                        <td className="py-2 pr-4 text-wears-espresso/70">
                          {(s.groupId && labelByGroupId.get(s.groupId)) ??
                            PAYMENT_METHOD_LABEL[s.paymentMethod ?? "EFECTIVO"]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {pendingExpenses.length > 0 && (
          <div className="mb-4 overflow-x-auto rounded-lg border border-red-200 bg-red-50/40 p-3">
            <h3 className="mb-2 text-sm font-semibold text-wears-black">
              Gastos e inversiones pendientes ({pendingExpenses.length})
            </h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-red-200 text-left text-wears-espresso/60">
                  <th className="py-2 pr-4">Tipo</th>
                  <th className="py-2 pr-4">Descripción</th>
                  <th className="py-2 pr-4">Método</th>
                  <th className="py-2 pr-4">Monto</th>
                  <th className="py-2 pr-4">Factura</th>
                </tr>
              </thead>
              <tbody>
                {pendingExpenses.map((e) => (
                  <tr key={e.id} className="border-b border-red-100">
                    <td className="py-2 pr-4">{TYPE_LABEL[e.type] ?? e.type}</td>
                    <td className="py-2 pr-4">{e.description}</td>
                    <td className="py-2 pr-4 text-wears-espresso/70">
                      {PAYMENT_METHOD_LABEL[e.paymentMethod] ?? e.paymentMethod}
                    </td>
                    <td className="py-2 pr-4 text-red-600">
                      −{formatUSD(e.amountUSD)}
                      {e.amountVES != null && (
                        <span className="block text-xs text-wears-espresso/50">
                          {formatVES(e.amountVES)}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {e.receiptUrl ? (
                        <a
                          href={e.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-wears-gold underline"
                        >
                          Ver
                        </a>
                      ) : (
                        <span className="text-wears-espresso/40">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <a href="/cajero/gastos" className="mt-2 inline-block text-xs text-wears-gold underline">
              Gestionar gastos e inversiones →
            </a>
          </div>
        )}

        {pendingSales.length === 0 && pendingExpenses.length === 0 && (
          <a href="/cajero/gastos" className="mb-4 inline-block text-xs text-wears-gold underline">
            Registrar un gasto o inversión →
          </a>
        )}

        <CloseRegisterButton pendingCount={pendingSales.length + pendingExpenses.length} />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Mi comisión</h2>
        {months.length === 0 && (
          <p className="text-sm text-wears-espresso/50">Aún no hay ventas con comisión marcada.</p>
        )}
        <div className="flex flex-col gap-2">
          {months.map((month) => {
            const accrued = accruedByMonth.get(month) ?? 0;
            const paid = paidByMonth.get(month);
            return (
              <div
                key={month}
                className="flex items-center justify-between rounded-lg border border-wears-tan/30 p-3 text-sm"
              >
                <span className="capitalize text-wears-black">{formatMonthKey(month)}</span>
                <span className="text-wears-espresso/70">{formatUSD(accrued)}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    paid !== undefined
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {paid !== undefined ? `Pagada (${formatUSD(paid)})` : "Pendiente"}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-wears-black">Comisiones de vendedores</h2>
        <p className="mb-3 text-sm text-wears-espresso/60">
          $1 de comisión por producto vendido, cuando una venta se marca con el vendedor que
          atendió al cliente.
        </p>
        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-wears-tan/30 p-3">
            <p className="text-xs text-wears-espresso/60">Comisión de hoy (todos)</p>
            <p className="text-lg font-semibold text-emerald-600">{formatUSD(sellerSummary.totalToday)}</p>
          </div>
          <div className="rounded-lg border border-wears-tan/30 p-3">
            <p className="text-xs text-wears-espresso/60">Pendiente de pago (todos)</p>
            <p className="text-lg font-semibold text-amber-700">{formatUSD(sellerSummary.totalPending)}</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                <th className="py-2 pr-4">Vendedor</th>
                <th className="py-2 pr-4">Hoy</th>
                <th className="py-2 pr-4">Pendiente de pago</th>
              </tr>
            </thead>
            <tbody>
              {sellerSummary.rows.map((r) => (
                <tr key={r.id} className="border-b border-wears-tan/10">
                  <td className="py-2 pr-4">
                    {r.name}
                    {!r.active && <span className="ml-1 text-xs text-wears-espresso/40">(inactivo)</span>}
                  </td>
                  <td className="py-2 pr-4 text-emerald-600">{formatUSD(r.today)}</td>
                  <td className="py-2 pr-4 text-amber-700">{formatUSD(r.pending)}</td>
                </tr>
              ))}
              {sellerSummary.rows.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-4 text-center text-wears-espresso/50">
                    Aún no hay vendedores registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">
          Cierres anteriores ({closings.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                <th className="py-2 pr-4">Fecha</th>
                <th className="py-2 pr-4">Ventas</th>
                <th className="py-2 pr-4">Total</th>
              </tr>
            </thead>
            <tbody>
              {closings.map((c) => (
                <tr key={c.id} className="border-b border-wears-tan/10">
                  <td className="py-2 pr-4 text-wears-espresso/70">
                    {formatDateTime(c.closedAt)}
                  </td>
                  <td className="py-2 pr-4">{c.saleCount}</td>
                  <td className="py-2 pr-4 text-emerald-600">{formatUSD(c.totalUSD)}</td>
                </tr>
              ))}
              {closings.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-4 text-center text-wears-espresso/50">
                    Aún no has cerrado caja.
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
