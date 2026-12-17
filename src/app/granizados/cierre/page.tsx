import { requireAdminOrCashier } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/inventory";
import { dayRangeFor, getSalesForDay, expectedByMethod, todayStr, getExpensesForDay, subtractExpenses } from "../data";
import { PAYMENT_METHODS, formatUSD, formatMoney, round2 } from "../menu";
import CashierFilter from "./cashier-filter";
import ClosingForm from "./closing-form";

export default async function GranizadosCierrePage({
  searchParams,
}: {
  searchParams: Promise<{ cajero?: string }>;
}) {
  await requireAdminOrCashier();
  const { cajero } = await searchParams;
  const selected = cajero && cajero !== "todos" ? cajero : null;

  const dia = todayStr();
  const { start, end } = dayRangeFor(dia);

  const [allSalesToday, filteredSales, closings, filteredExpenses] = await Promise.all([
    getSalesForDay(start, end),
    selected ? getSalesForDay(start, end, selected) : getSalesForDay(start, end),
    prisma.granizadoClosing.findMany({ where: { dayStart: start }, orderBy: { createdAt: "desc" } }),
    selected ? getExpensesForDay(start, end, selected) : getExpensesForDay(start, end),
  ]);

  const cashierOptions = [
    ...new Map(allSalesToday.map((s) => [s.cashierUserId, { id: s.cashierUserId, name: s.cashierName }])).values(),
  ];
  const cashierLabel = selected
    ? (cashierOptions.find((c) => c.id === selected)?.name ?? "Cajero")
    : "Todos";

  const live = filteredSales.filter((s) => !s.voided);
  const totalUSD = round2(live.reduce((s, v) => s + v.totalUSD, 0));
  const expected = subtractExpenses(expectedByMethod(filteredSales), filteredExpenses);
  const expectedByKey = Object.fromEntries(
    PAYMENT_METHODS.map((m) => [m.key, expected[m.key].amount])
  ) as Record<(typeof PAYMENT_METHODS)[number]["key"], number>;
  const expenseTotal = round2(filteredExpenses.reduce((s, e) => s + e.amountUSD, 0));

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-wears-black">Cierre de caja</h1>
          <p className="text-wears-espresso/60">Cuenta el dinero y compáralo con lo vendido.</p>
        </div>
        <CashierFilter value={selected ?? "todos"} options={cashierOptions} />
      </div>
      <p className="mb-5 text-sm text-wears-espresso/60">
        Hoy · {cashierLabel} · {live.length} venta{live.length === 1 ? "" : "s"} por {formatUSD(totalUSD)}
        {expenseTotal > 0 && <> · gastos/inversiones -{formatUSD(expenseTotal)}</>}. El efectivo esperado ya
        descuenta los vueltos{expenseTotal > 0 ? " y los gastos/inversiones del día" : ""}.{" "}
        <a href="/granizados/gastos" className="text-wears-gold underline">
          Ver gastos e inversiones →
        </a>
      </p>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
          <h3 className="mb-3 font-semibold text-wears-black">Cuenta lo que hay en caja</h3>
          <ClosingForm
            dayStart={start.toISOString()}
            cashierUserId={selected}
            cashierLabel={cashierLabel}
            expected={expectedByKey}
          />
        </section>

        <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
          <h3 className="mb-3 font-semibold text-wears-black">Cierres guardados de este día</h3>
          {closings.length === 0 && (
            <p className="text-sm text-wears-espresso/50">Todavía no hay cierres guardados este día.</p>
          )}
          <div className="flex flex-col gap-3">
            {closings.map((c) => {
              const expectedJson = c.expected as Record<string, number>;
              const countedJson = c.counted as Record<string, number>;
              return (
                <div key={c.id} className="border-b border-wears-tan/10 pb-3">
                  <p className="font-semibold text-wears-black">
                    {formatDateTime(c.createdAt)} · {c.cashierLabel}{" "}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                        c.balances ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                      }`}
                    >
                      {c.balances ? "Cuadra" : "Con diferencias"}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-wears-espresso/60">
                    {PAYMENT_METHODS.filter((m) => countedJson[m.key] !== undefined)
                      .map(
                        (m) =>
                          `${m.label}: ${formatMoney(countedJson[m.key], m.currency)} (esperado ${formatMoney(expectedJson[m.key] ?? 0, m.currency)})`
                      )
                      .join(" · ")}
                  </p>
                  {c.notes && <p className="mt-1 text-sm text-wears-black">{c.notes}</p>}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
