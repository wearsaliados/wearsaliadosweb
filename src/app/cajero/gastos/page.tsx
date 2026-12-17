import { requireCashier } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatUSD, formatVES, formatDateTime } from "@/lib/inventory";
import { getEffectiveRate } from "@/lib/exchange-rate";
import ExpenseForm from "./expense-form";
import DeleteExpenseButton from "./delete-expense-button";

const TYPE_LABEL: Record<string, string> = { GASTO: "Gasto", INVERSION: "Inversión" };
const PAYMENT_METHOD_LABEL: Record<string, string> = {
  EFECTIVO: "Efectivo",
  BOLIVARES: "Bolívares",
  USDT: "USDT",
  BANESCO_PANAMA: "Banesco Panamá",
};

export default async function GastosPage() {
  const session = await requireCashier();
  const [pending, effectiveRate] = await Promise.all([
    prisma.cashExpense.findMany({
      where: { cashierUserId: session.userId, cashClosingId: null },
      orderBy: { createdAt: "desc" },
    }),
    getEffectiveRate(),
  ]);

  const total = pending.reduce((s, e) => s + e.amountUSD, 0);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-wears-black">Gastos e inversiones</h1>
        <p className="text-sm text-wears-espresso/60">
          Se pagan con el dinero de esta misma caja: al cerrar caja, se descuentan del saldo
          esperado del método de pago que elijas aquí.
        </p>
      </div>

      <section className="rounded-xl border border-wears-gold/40 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Nuevo gasto o inversión</h2>
        <ExpenseForm effectiveRate={effectiveRate?.rate ?? null} />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">
          Pendientes de cierre ({pending.length}) — {formatUSD(total)}
        </h2>
        {pending.length === 0 ? (
          <p className="text-sm text-wears-espresso/50">
            No has registrado gastos o inversiones desde el último cierre.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                  <th className="py-2 pr-4">Fecha</th>
                  <th className="py-2 pr-4">Tipo</th>
                  <th className="py-2 pr-4">Descripción</th>
                  <th className="py-2 pr-4">Método</th>
                  <th className="py-2 pr-4">Monto</th>
                  <th className="py-2 pr-4">Factura</th>
                  <th className="py-2 pr-4" />
                </tr>
              </thead>
              <tbody>
                {pending.map((e) => (
                  <tr key={e.id} className="border-b border-wears-tan/10">
                    <td className="py-2 pr-4 text-wears-espresso/70">{formatDateTime(e.createdAt)}</td>
                    <td className="py-2 pr-4">{TYPE_LABEL[e.type]}</td>
                    <td className="py-2 pr-4">{e.description}</td>
                    <td className="py-2 pr-4">{PAYMENT_METHOD_LABEL[e.paymentMethod]}</td>
                    <td className="py-2 pr-4 text-red-600">
                      -{formatUSD(e.amountUSD)}
                      {e.amountVES && (
                        <div className="text-xs text-wears-espresso/50">-{formatVES(e.amountVES)}</div>
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      {e.receiptUrl ? (
                        <a
                          href={e.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-wears-gold hover:underline"
                        >
                          Ver
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2 pr-4">
                      <DeleteExpenseButton expenseId={e.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
