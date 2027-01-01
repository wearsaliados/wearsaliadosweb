import "server-only";
import { prisma } from "@/lib/prisma";
import { startOfVenezuelaDay } from "@/lib/inventory";
import { PAYMENT_METHODS, PAYMENT_METHOD_BY_KEY, round2, type PaymentMethodCode } from "./menu";

/** Rango [inicio, fin) del día de Venezuela para una fecha "AAAA-MM-DD". */
export function dayRangeFor(dateStr: string): { start: Date; end: Date } {
  const start = startOfVenezuelaDay(new Date(dateStr + "T12:00:00Z"));
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

export function todayStr(): string {
  return startOfVenezuelaDay().toISOString().slice(0, 10);
}

export async function getSalesForDay(dayStart: Date, dayEnd: Date, cashierUserId?: string) {
  return prisma.granizadoSale.findMany({
    where: {
      createdAt: { gte: dayStart, lt: dayEnd },
      ...(cashierUserId ? { cashierUserId } : {}),
    },
    include: { items: true, payments: true },
    orderBy: { createdAt: "desc" },
  });
}

export type MethodTotal = { amount: number; amountUSD: number };

/**
 * Esperado por método = suma de pagos de ese método (en su moneda) de las
 * ventas no anuladas, menos los vueltos entregados en esa misma moneda
 * (el vuelto en $ resta de Efectivo $, el vuelto en Bs resta de Efectivo Bs).
 */
export function expectedByMethod(
  sales: Awaited<ReturnType<typeof getSalesForDay>>
): Record<PaymentMethodCode, MethodTotal> {
  const out = {} as Record<PaymentMethodCode, MethodTotal>;
  for (const m of PAYMENT_METHODS) out[m.key] = { amount: 0, amountUSD: 0 };

  for (const sale of sales) {
    if (sale.voided) continue;
    for (const p of sale.payments) {
      const key = p.method as PaymentMethodCode;
      out[key].amount = round2(out[key].amount + p.amount);
      out[key].amountUSD = round2(out[key].amountUSD + p.amountUSD);
    }
    if (sale.changeCurrency && sale.changeAmount) {
      const key: PaymentMethodCode = sale.changeCurrency === "VES" ? "EFECTIVO_VES" : "EFECTIVO_USD";
      out[key].amount = round2(out[key].amount - sale.changeAmount);
      out[key].amountUSD = round2(out[key].amountUSD - (sale.changeAmountUSD ?? 0));
    }
  }
  return out;
}

export async function getActiveDrinks() {
  return prisma.granizadoDrink.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });
}

export async function getExpensesForDay(dayStart: Date, dayEnd: Date, cashierUserId?: string) {
  return prisma.granizadoExpense.findMany({
    where: {
      createdAt: { gte: dayStart, lt: dayEnd },
      ...(cashierUserId ? { cashierUserId } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
}

/**
 * Resta de "expected" los gastos e inversiones del día (en la moneda de cada
 * método) — el dinero que sale de la caja para pagarlos ya no está ahí.
 */
export function subtractExpenses(
  expected: Record<PaymentMethodCode, MethodTotal>,
  expenses: Awaited<ReturnType<typeof getExpensesForDay>>
): Record<PaymentMethodCode, MethodTotal> {
  const out = {} as Record<PaymentMethodCode, MethodTotal>;
  for (const m of PAYMENT_METHODS) out[m.key] = { ...expected[m.key] };
  for (const e of expenses) {
    const key = e.paymentMethod as PaymentMethodCode;
    const def = PAYMENT_METHOD_BY_KEY[key];
    const amount = def.currency === "VES" ? (e.amountVES ?? 0) : e.amountUSD;
    out[key].amount = round2(out[key].amount - amount);
    out[key].amountUSD = round2(out[key].amountUSD - e.amountUSD);
  }
  return out;
}
