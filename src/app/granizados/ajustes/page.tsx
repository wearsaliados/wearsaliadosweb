import { requireAdminOrCashier } from "@/lib/auth";
import { SIZES, AFTER_SIZES, TOPPING_GROUPS, formatUSD } from "../menu";

export default async function GranizadosAjustesPage() {
  await requireAdminOrCashier();

  const rows: { label: string; value: string }[] = [
    ...SIZES.map((s) => ({ label: `${s.name} ${s.oz} oz`, value: formatUSD(s.price) })),
    { label: "Firmas de la casa", value: "+ " + formatUSD(1) + " sobre el tamaño" },
    { label: "Especiales (16 oz)", value: formatUSD(3.99) },
    ...AFTER_SIZES.map((s) => ({ label: `Carta After ${s.name}`, value: formatUSD(s.price) })),
    ...TOPPING_GROUPS.map((g) => ({ label: `Toppings ${g.group.toLowerCase()}`, value: formatUSD(g.price) })),
    { label: "Pase libre (3 toppings)", value: formatUSD(1.5) },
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
