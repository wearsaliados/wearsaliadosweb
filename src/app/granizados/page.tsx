import { requireAdminOrCashier } from "@/lib/auth";
import { getEffectiveRate } from "@/lib/exchange-rate";
import SaleBuilder from "./sale-builder";

export default async function GranizadosVenderPage() {
  await requireAdminOrCashier();
  const effectiveRate = await getEffectiveRate();

  return (
    <SaleBuilder effectiveRate={effectiveRate?.rate ?? null} rateSource={effectiveRate?.source ?? null} />
  );
}
