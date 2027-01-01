import { requireAdminOrCashier } from "@/lib/auth";
import { getEffectiveRate } from "@/lib/exchange-rate";
import { getActiveDrinks } from "./data";
import SaleBuilder from "./sale-builder";

export default async function GranizadosVenderPage() {
  await requireAdminOrCashier();
  const [effectiveRate, drinks] = await Promise.all([getEffectiveRate(), getActiveDrinks()]);

  return (
    <SaleBuilder
      effectiveRate={effectiveRate?.rate ?? null}
      rateSource={effectiveRate?.source ?? null}
      drinks={drinks.map((d) => ({ id: d.id, name: d.name, price: d.price, quantity: d.quantity }))}
    />
  );
}
