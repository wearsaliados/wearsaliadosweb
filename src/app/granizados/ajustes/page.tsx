import { requireAdminOrCashier } from "@/lib/auth";
import { SIZES, AFTER_SIZES, TOPPING_PRICE_FLAT, saborExtra, formatUSD } from "../menu";

export default async function GranizadosAjustesPage() {
  await requireAdminOrCashier();

  const rows: { label: string; value: string }[] = [
    ...SIZES.map((s) => ({ label: `${s.name} ${s.oz} oz`, value: formatUSD(s.price) })),
    ...AFTER_SIZES.map((s) => ({ label: `Carta After ${s.name}`, value: formatUSD(s.price) })),
    { label: "Toppings extra (cada uno)", value: formatUSD(TOPPING_PRICE_FLAT) },
    { label: "Toddy (sabor de temporada)", value: `+ ${formatUSD(saborExtra("Toddy"))}` },
  ];

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-wears-black">Ajustes</h1>
      <p className="mb-5 text-wears-espresso/60">Precios de la caja de granizados.</p>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h3 className="mb-3 font-semibold text-wears-black">Precios cargados</h3>
        <div className="divide-y divide-wears-tan/10 text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between py-2">
              <span>{r.label}</span>
              <b>{r.value}</b>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-wears-espresso/50">
          Para cambiar un precio o agregar un sabor, pídeselo a Claude y se actualiza la caja.
        </p>
      </section>
    </div>
  );
}
