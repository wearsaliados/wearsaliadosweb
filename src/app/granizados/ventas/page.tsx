import { requireAdminOrCashier } from "@/lib/auth";
import StatCard from "@/components/stat-card";
import BarList from "@/components/bar-list";
import { dayRangeFor, getSalesForDay, todayStr } from "../data";
import { PAYMENT_METHOD_BY_KEY, formatUSD, formatVES, formatMoney, round2 } from "../menu";
import DayPicker from "./day-picker";
import VoidSaleButton from "./void-sale-button";
import CsvButton, { type CsvRow } from "./csv-button";

const VE_TIME = new Intl.DateTimeFormat("es-VE", {
  timeZone: "America/Caracas",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function GranizadosVentasPage({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string }>;
}) {
  const session = await requireAdminOrCashier();
  const { dia: diaParam } = await searchParams;
  const dia = diaParam || todayStr();
  const { start, end } = dayRangeFor(dia);

  const sales = await getSalesForDay(start, end);
  const live = sales.filter((s) => !s.voided);

  const ascending = [...sales].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const numberById = new Map(ascending.map((s, i) => [s.id, i + 1]));

  const totalUSD = round2(live.reduce((s, v) => s + v.totalUSD, 0));
  const unidades = live.reduce((s, v) => s + v.items.reduce((a, i) => a + i.quantity, 0), 0);
  const gratis = live.reduce(
    (s, v) => s + v.items.filter((i) => i.category === "PROMO").reduce((a, i) => a + i.quantity, 0),
    0
  );

  const porMetodo = new Map<string, { amountUSD: number; amount: number }>();
  for (const sale of live) {
    for (const p of sale.payments) {
      const cur = porMetodo.get(p.method) ?? { amountUSD: 0, amount: 0 };
      cur.amountUSD = round2(cur.amountUSD + p.amountUSD);
      cur.amount = round2(cur.amount + p.amount);
      porMetodo.set(p.method, cur);
    }
  }

  const topMap = new Map<string, number>();
  for (const sale of live) {
    for (const item of sale.items) {
      const key =
        item.category !== "SABOR" && item.sabor ? `${item.name} (${item.sabor})` : item.name;
      topMap.set(key, (topMap.get(key) ?? 0) + item.quantity);
    }
  }
  const topItems = [...topMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, qty]) => ({ name, value: qty, hint: `${qty} und.` }));

  const vasos: Record<number, number> = { 5: 0, 12: 0, 16: 0 };
  const toppingCounts = new Map<string, number>();
  for (const sale of live) {
    for (const item of sale.items) {
      if (item.oz) vasos[item.oz] = (vasos[item.oz] ?? 0) + item.quantity;
      for (const t of item.toppings) toppingCounts.set(t, (toppingCounts.get(t) ?? 0) + item.quantity);
    }
  }
  const vasosItems = [
    { name: "Vasos 5 oz", value: vasos[5] ?? 0, hint: `${vasos[5] ?? 0} und.` },
    { name: "Vasos 12 oz", value: vasos[12] ?? 0, hint: `${vasos[12] ?? 0} und.` },
    { name: "Vasos 16 oz", value: vasos[16] ?? 0, hint: `${vasos[16] ?? 0} und.` },
    ...[...toppingCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, qty]) => ({ name, value: qty, hint: `${qty} porc.` })),
  ];

  const regalosMap = new Map<string, number>();
  for (const sale of live) {
    for (const item of sale.items) {
      if (item.category !== "PROMO") continue;
      const key = `${item.name} · ${item.sizeLabel || "Única"} · ${item.hasAlcohol ? "Con alcohol" : "Sin alcohol"}`;
      regalosMap.set(key, (regalosMap.get(key) ?? 0) + item.quantity);
    }
  }
  const regalosItems = [...regalosMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, qty]) => ({ name, value: qty, hint: `${qty} und.` }));

  const csvHeader = [
    "Fecha",
    "Hora",
    "Venta",
    "Cajero",
    "Producto",
    "Sabor",
    "Tamaño",
    "Con alcohol",
    "Toppings",
    "Cant",
    "Precio unit $",
    "Total venta $",
    "Total venta Bs",
    "Tasa",
    "Pagos",
    "Estado",
  ];
  const csvRows: CsvRow[] = [];
  for (const sale of ascending) {
    const estado = sale.voided ? `Anulada: ${sale.voidReason ?? ""}` : "OK";
    const pagos = sale.payments
      .map((p) => `${PAYMENT_METHOD_BY_KEY[p.method as keyof typeof PAYMENT_METHOD_BY_KEY].label} ${p.amount}`)
      .join(" | ");
    for (const item of sale.items) {
      csvRows.push([
        dia,
        VE_TIME.format(sale.createdAt),
        numberById.get(sale.id) ?? "",
        sale.cashierName,
        item.name,
        item.sabor ?? "",
        item.sizeLabel ?? "",
        item.hasAlcohol ? "Sí" : "No",
        item.toppings.join(" + "),
        item.quantity,
        item.unitPrice,
        sale.totalUSD,
        sale.totalVES,
        sale.tasa,
        pagos,
        estado,
      ]);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-wears-black">Ventas del día</h1>
          <p className="text-wears-espresso/60">Lectura de todo lo cobrado en la barra.</p>
        </div>
        <DayPicker value={dia} />
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Vendido" value={formatUSD(totalUSD)} tone="success" />
        <StatCard label="Ventas" value={String(live.length)} />
        <StatCard label="Granizados servidos" value={String(unidades)} />
        <StatCard label="Ticket promedio" value={formatUSD(live.length ? totalUSD / live.length : 0)} />
        <StatCard label="Promos sin costo" value={String(gratis)} />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
          <h3 className="mb-3 font-semibold text-wears-black">Cobrado por método</h3>
          <BarList
            items={[...porMetodo.entries()].map(([method, v]) => {
              const def = PAYMENT_METHOD_BY_KEY[method as keyof typeof PAYMENT_METHOD_BY_KEY];
              return { name: def.label, value: v.amountUSD, hint: formatMoney(v.amount, def.currency) };
            })}
            formatValue={(v) => formatUSD(v)}
          />
        </section>
        <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
          <h3 className="mb-3 font-semibold text-wears-black">Lo más vendido</h3>
          <BarList items={topItems} />
        </section>
        <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
          <h3 className="mb-3 font-semibold text-wears-black">Vasos y toppings usados</h3>
          <BarList items={vasosItems} />
        </section>
      </div>

      {regalosItems.length > 0 && (
        <div className="mb-6">
          <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
            <h3 className="mb-3 font-semibold text-wears-black">Regalos y canjes entregados</h3>
            <BarList items={regalosItems} />
          </section>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-semibold text-wears-black">Detalle de ventas</h3>
        <CsvButton header={csvHeader} rows={csvRows} dia={dia} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-wears-tan/30 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
              <th className="px-3 py-2">Hora</th>
              <th className="px-3 py-2">N.º</th>
              <th className="px-3 py-2">Cajero</th>
              <th className="px-3 py-2">Detalle</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Pago</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {sales.map((sale) => (
              <tr
                key={sale.id}
                className={`border-b border-wears-tan/10 ${sale.voided ? "text-wears-espresso/40 line-through" : ""}`}
              >
                <td className="px-3 py-2 align-top">{VE_TIME.format(sale.createdAt)}</td>
                <td className="px-3 py-2 align-top">{numberById.get(sale.id)}</td>
                <td className="px-3 py-2 align-top">{sale.cashierName}</td>
                <td className="px-3 py-2 align-top">
                  {sale.items.map((i) => (
                    <div key={i.id}>
                      {i.quantity}× {i.name}
                      {i.sabor && i.category !== "SABOR" ? ` ${i.sabor}` : ""}
                      {i.sizeLabel ? ` · ${i.sizeLabel}` : ""}
                      {i.toppings.length ? ` + ${i.toppings.join(", ")}` : ""}
                      {i.hasAlcohol ? " · Con alcohol" : ""}
                      {i.reference ? ` · Ref.: ${i.reference}` : ""}
                    </div>
                  ))}
                </td>
                <td className="px-3 py-2 align-top">
                  <b className="not-italic">{formatUSD(sale.totalUSD)}</b>
                  {sale.totalVES > 0 && (
                    <div className="text-xs text-wears-espresso/50">{formatVES(sale.totalVES)}</div>
                  )}
                </td>
                <td className="px-3 py-2 align-top">
                  {sale.payments.length
                    ? sale.payments.map((p) => (
                        <div key={p.id}>
                          {PAYMENT_METHOD_BY_KEY[p.method as keyof typeof PAYMENT_METHOD_BY_KEY].label}{" "}
                          {formatMoney(p.amount, PAYMENT_METHOD_BY_KEY[p.method as keyof typeof PAYMENT_METHOD_BY_KEY].currency)}
                          {p.reference ? ` · Ref. ${p.reference}` : ""}
                        </div>
                      ))
                    : "Promoción"}
                  {sale.changeCurrency && sale.changeAmount && (
                    <div className="text-xs text-wears-espresso/50">
                      Vuelto {formatMoney(sale.changeAmount, sale.changeCurrency as "USD" | "VES")}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2 align-top">
                  {sale.voided ? (
                    <>
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Anulada
                      </span>
                      <div className="mt-1 text-xs text-wears-espresso/50">{sale.voidReason}</div>
                    </>
                  ) : session.role === "ADMIN" ? (
                    <VoidSaleButton saleId={sale.id} />
                  ) : null}
                </td>
              </tr>
            ))}
            {sales.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-wears-espresso/50">
                  No hay ventas registradas este día.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
