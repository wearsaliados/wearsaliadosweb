import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/inventory";
import { toggleGranizadoDrinkActive } from "../actions";
import DrinkForm from "./drink-form";
import StockForm from "./stock-form";
import PriceForm from "./price-form";

export default async function GranizadosBebidasPage() {
  await requireAdmin();

  const drinks = await prisma.granizadoDrink.findMany({
    orderBy: { name: "asc" },
    include: { movements: { orderBy: { createdAt: "desc" }, take: 5 } },
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-extrabold text-wears-black">Bebidas</h1>
        <p className="text-wears-espresso/60">
          Inventario de las bebidas que se venden sueltas en la caja de granizados (Polar,
          refrescos, agua). A diferencia del menú de granizados, aquí sí se descuenta stock real
          con cada venta.
        </p>
      </div>

      <section className="rounded-xl border border-wears-gold/40 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Agregar bebida nueva</h2>
        <DrinkForm />
      </section>

      <section className="rounded-xl border border-wears-tan/30 bg-white p-5 shadow-sm">
        <h2 className="mb-3 font-semibold text-wears-black">Catálogo ({drinks.length})</h2>
        <div className="flex flex-col gap-4">
          {drinks.map((d) => {
            const lowStock = d.quantity <= d.minStock;
            return (
              <div
                key={d.id}
                className={`rounded-xl border p-4 ${
                  !d.active
                    ? "border-wears-tan/20 bg-wears-sand/20 opacity-60"
                    : lowStock
                      ? "border-red-300 bg-red-50/40"
                      : "border-wears-tan/30"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-wears-black">
                      {d.name}
                      {!d.active && (
                        <span className="ml-2 rounded-full bg-gray-200 px-2 py-0.5 text-xs text-gray-600">
                          Inactiva
                        </span>
                      )}
                    </p>
                    <p className={`text-sm ${lowStock ? "text-red-600 font-semibold" : "text-wears-espresso/60"}`}>
                      {d.quantity} unidades en existencia
                      {lowStock && " · ¡stock bajo!"} · mínimo {d.minStock}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <PriceForm drinkId={d.id} price={d.price} />
                    <form
                      action={toggleGranizadoDrinkActive.bind(null, d.id, !d.active)}
                    >
                      <button
                        className={`rounded-full border px-3 py-1 text-xs ${
                          d.active
                            ? "border-red-300 text-red-600 hover:bg-red-50"
                            : "border-emerald-300 text-emerald-600 hover:bg-emerald-50"
                        }`}
                      >
                        {d.active ? "Desactivar" : "Activar"}
                      </button>
                    </form>
                  </div>
                </div>

                <div className="mt-3 border-t border-wears-tan/10 pt-3">
                  <StockForm drinkId={d.id} />
                </div>

                {d.movements.length > 0 && (
                  <div className="mt-3 border-t border-wears-tan/10 pt-2 text-xs text-wears-espresso/50">
                    {d.movements.map((m) => (
                      <p key={m.id}>
                        {formatDateTime(m.createdAt)} ·{" "}
                        {m.type === "RECEIVE" ? "Entrada" : m.type === "SALE" ? "Venta" : "Ajuste"}:{" "}
                        <span className={m.quantityDelta > 0 ? "text-emerald-600" : "text-red-600"}>
                          {m.quantityDelta > 0 ? "+" : ""}
                          {m.quantityDelta}
                        </span>
                        {m.note ? ` · ${m.note}` : ""}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {drinks.length === 0 && (
            <p className="text-sm text-wears-espresso/50">Aún no has agregado ninguna bebida.</p>
          )}
        </div>
      </section>
    </div>
  );
}
