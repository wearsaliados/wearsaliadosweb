import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatUSD, formatDate, formatDateTime, startOfVenezuelaDay } from "@/lib/inventory";
import SettlementForm from "./settlement-form";
import { markAllCasheaPaid } from "./actions";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export default async function CasheaPage() {
  await requireAdmin();

  const [casheaPayments, settlements] = await Promise.all([
    prisma.salePayment.findMany({
      where: { method: "CASHEA" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.casheaSettlement.findMany({
      orderBy: { createdAt: "desc" },
      include: { createdBy: true },
    }),
  ]);

  const totalInicial = round2(casheaPayments.reduce((s, p) => s + p.amountUSD, 0));
  const totalFinanced = round2(
    casheaPayments.reduce((s, p) => s + (p.casheaFinancedUSD ?? 0), 0)
  );
  const totalSettled = round2(settlements.reduce((s, s2) => s + s2.amountUSD, 0));
  const pending = round2(totalFinanced - totalSettled);

  const byDay = new Map<number, { label: string; inicial: number; financiado: number; count: number }>();
  for (const p of casheaPayments) {
    const key = startOfVenezuelaDay(p.createdAt).getTime();
    const current = byDay.get(key) ?? { label: formatDate(p.createdAt), inicial: 0, financiado: 0, count: 0 };
    current.inicial += p.amountUSD;
    current.financiado += p.casheaFinancedUSD ?? 0;
    current.count += 1;
    byDay.set(key, current);
  }
  const days = [...byDay.entries()].sort((a, b) => b[0] - a[0]).map(([, v]) => v);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-wears-black">Cashea</h1>
        <p className="text-sm text-wears-espresso/60">
          Ventas de Cueros Wears Club pagadas con Cashea: el inicial que recibimos de una vez y lo
          que Cashea nos financia (una cuenta por cobrar aparte del dinero de la caja).
        </p>
      </div>

      <section className="rounded-xl border border-wears-gold/40 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-wears-black">Pendiente que nos debe Cashea</h2>
        <p className="mb-4 text-3xl font-bold text-amber-700">{formatUSD(pending)}</p>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-wears-tan/30 p-3">
            <p className="text-xs text-wears-espresso/60">Total financiado (histórico)</p>
            <p className="text-lg font-semibold text-wears-black">{formatUSD(totalFinanced)}</p>
          </div>
          <div className="rounded-lg border border-wears-tan/30 p-3">
            <p className="text-xs text-wears-espresso/60">Total pagado por Cashea</p>
            <p className="text-lg font-semibold text-emerald-600">{formatUSD(totalSettled)}</p>
          </div>
          <div className="rounded-lg border border-wears-tan/30 p-3">
            <p className="text-xs text-wears-espresso/60">Total recibido de inicial</p>
            <p className="text-lg font-semibold text-wears-black">{formatUSD(totalInicial)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SettlementForm />
          {pending > 0 && (
            <form action={markAllCasheaPaid.bind(null, pending)}>
              <button
                type="submit"
                className="rounded-full border border-emerald-300 bg-emerald-50 px-4 py-1.5 text-sm text-emerald-700 hover:bg-emerald-100"
              >
                Marcar todo como pagado ({formatUSD(pending)})
              </button>
            </form>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Por día</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                <th className="py-2 pr-4">Fecha</th>
                <th className="py-2 pr-4">Ventas</th>
                <th className="py-2 pr-4">Inicial recibido</th>
                <th className="py-2 pr-4">Financiado por Cashea</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.label} className="border-b border-wears-tan/10">
                  <td className="py-2 pr-4 capitalize text-wears-espresso/70">{d.label}</td>
                  <td className="py-2 pr-4">{d.count}</td>
                  <td className="py-2 pr-4 text-emerald-600">{formatUSD(d.inicial)}</td>
                  <td className="py-2 pr-4 text-amber-700">{formatUSD(d.financiado)}</td>
                </tr>
              ))}
              {days.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-wears-espresso/50">
                    Aún no hay ventas pagadas con Cashea.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Historial de pagos de Cashea</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                <th className="py-2 pr-4">Fecha</th>
                <th className="py-2 pr-4">Monto</th>
                <th className="py-2 pr-4">Nota</th>
                <th className="py-2 pr-4">Registrado por</th>
                <th className="py-2 pr-4">Comprobante</th>
              </tr>
            </thead>
            <tbody>
              {settlements.map((s) => (
                <tr key={s.id} className="border-b border-wears-tan/10">
                  <td className="py-2 pr-4 text-wears-espresso/70">{formatDateTime(s.createdAt)}</td>
                  <td className="py-2 pr-4 text-emerald-600">{formatUSD(s.amountUSD)}</td>
                  <td className="py-2 pr-4 text-wears-espresso/70">{s.note ?? "—"}</td>
                  <td className="py-2 pr-4 text-wears-espresso/60">{s.createdBy?.name ?? "—"}</td>
                  <td className="py-2 pr-4">
                    {s.receiptUrl ? (
                      <a
                        href={s.receiptUrl}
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
              {settlements.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-wears-espresso/50">
                    Aún no se ha registrado ningún pago de Cashea.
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
