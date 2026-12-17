import { requireAdminOrCashier } from "@/lib/auth";
import { dayRangeFor, getExpensesForDay, todayStr } from "../data";
import { getEffectiveRate } from "@/lib/exchange-rate";
import { PAYMENT_METHOD_BY_KEY, formatUSD, formatMoney, round2 } from "../menu";
import ExpenseForm from "./expense-form";
import DeleteExpenseButton from "./delete-expense-button";

const TYPE_LABEL: Record<string, string> = { GASTO: "Gasto", INVERSION: "Inversión" };

export default async function GranizadosGastosPage() {
  const session = await requireAdminOrCashier();
  const dia = todayStr();
  const { start, end } = dayRangeFor(dia);

  const [expenses, effectiveRate] = await Promise.all([
    getExpensesForDay(start, end),
    getEffectiveRate(),
  ]);

  const total = round2(expenses.reduce((s, e) => s + e.amountUSD, 0));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-wears-black">Gastos e inversiones</h1>
        <p className="text-sm text-wears-espresso/60">
          Se pagan con el dinero de esta caja: el cierre de hoy descuenta estos montos del
          esperado del método de pago que elijas aquí.
        </p>
      </div>

      <section className="rounded-xl border border-wears-gold/40 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Nuevo gasto o inversión</h2>
        <ExpenseForm effectiveRate={effectiveRate?.rate ?? null} />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">
          Hoy ({expenses.length}) — {formatUSD(total)}
        </h2>
        {expenses.length === 0 ? (
          <p className="text-sm text-wears-espresso/50">
            No se han registrado gastos ni inversiones hoy.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                  <th className="py-2 pr-4">Cajero</th>
                  <th className="py-2 pr-4">Tipo</th>
                  <th className="py-2 pr-4">Descripción</th>
                  <th className="py-2 pr-4">Método</th>
                  <th className="py-2 pr-4">Monto</th>
                  <th className="py-2 pr-4">Factura</th>
                  <th className="py-2 pr-4" />
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => {
                  const def = PAYMENT_METHOD_BY_KEY[e.paymentMethod as keyof typeof PAYMENT_METHOD_BY_KEY];
                  return (
                    <tr key={e.id} className="border-b border-wears-tan/10">
                      <td className="py-2 pr-4 text-wears-espresso/70">{e.cashierName}</td>
                      <td className="py-2 pr-4">{TYPE_LABEL[e.type] ?? e.type}</td>
                      <td className="py-2 pr-4">{e.description}</td>
                      <td className="py-2 pr-4 text-wears-espresso/70">{def?.label ?? e.paymentMethod}</td>
                      <td className="py-2 pr-4 text-red-600">
                        -{formatUSD(e.amountUSD)}
                        {e.amountVES != null && def?.currency === "VES" && (
                          <div className="text-xs text-wears-espresso/50">
                            -{formatMoney(e.amountVES, "VES")}
                          </div>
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
                        {e.cashierUserId === session.userId && <DeleteExpenseButton expenseId={e.id} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
