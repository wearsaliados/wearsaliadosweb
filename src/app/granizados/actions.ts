"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireAdminOrCashier } from "@/lib/auth";
import { getEffectiveRate } from "@/lib/exchange-rate";
import { getSalesForDay, expectedByMethod, getExpensesForDay, subtractExpenses } from "./data";
import {
  MENU_ITEM_BY_ID,
  PAYMENT_METHOD_BY_KEY,
  PAYMENT_METHODS,
  SABORES,
  TOPPING_PRICE,
  sizesFor,
  unitPriceFor,
  cartTotal,
  sealsCount,
  round2,
  formatUSD,
  formatVES,
  type PaymentMethodCode,
  type SizeOption,
} from "./menu";

const cartLineSchema = z.object({
  productId: z.string().min(1),
  sizeKey: z.string(),
  sabor: z.string(),
  reference: z.string(),
  toppings: z.array(z.string()),
  quantity: z.number().int().positive(),
});

const paymentSchema = z.object({
  method: z.enum([
    "EFECTIVO_USD",
    "EFECTIVO_VES",
    "PAGO_MOVIL",
    "PUNTO_VENTA",
    "ZELLE",
    "USDT",
    "BANESCO_PANAMA",
  ]),
  amount: z.number().positive(),
  reference: z.string(),
});

const registerSchema = z.object({
  cart: z.array(cartLineSchema).min(1, "El ticket está vacío"),
  payments: z.array(paymentSchema),
  changeCurrency: z.enum(["USD", "VES"]).nullable(),
});

export type RegisterSaleInput = z.infer<typeof registerSchema>;

export type RegisterSaleResult = {
  error?: string;
  success?: {
    total: number;
    totalVES: number;
    cashierName: string;
    change: { currency: "USD" | "VES"; amount: number; amountUSD: number } | null;
    seals: number;
  };
};

export async function registerGranizadoSale(input: RegisterSaleInput): Promise<RegisterSaleResult> {
  const session = await requireAdminOrCashier();
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { cart, payments, changeCurrency } = parsed.data;

  const preparedLines: {
    productKey: string;
    category: "SABOR" | "FIRMA" | "ESPECIAL" | "AFTER" | "PROMO";
    name: string;
    sabor: string;
    sizeLabel: string;
    oz: number | null;
    toppings: string[];
    quantity: number;
    unitPrice: number;
    reference: string;
  }[] = [];

  for (const line of cart) {
    const item = MENU_ITEM_BY_ID[line.productId];
    if (!item) return { error: "Uno de los productos del ticket ya no existe en el menú." };

    const validSizes = sizesFor(item);
    let size: SizeOption | null = null;
    if (validSizes) {
      size = validSizes.find((s) => s.key === line.sizeKey) ?? null;
      if (!size) return { error: `Elige el tamaño de ${item.name}.` };
    }

    for (const t of line.toppings) {
      if (!Object.prototype.hasOwnProperty.call(TOPPING_PRICE, t)) {
        return { error: `Topping desconocido: ${t}` };
      }
    }

    let sabor = item.sabor ?? "";
    if (item.kind === "gratis" || item.kind === "canje") {
      if (!SABORES.includes(line.sabor)) {
        return { error: `Elige el sabor de ${item.name}.` };
      }
      sabor = line.sabor;
    }
    if (item.kind === "gratis" && !line.reference.trim()) {
      return { error: "Anota qué producto Wears compró el cliente (Grumete gratis)." };
    }

    const unitPrice = unitPriceFor(item, size, line.toppings);

    preparedLines.push({
      productKey: item.id,
      category: item.category,
      name: item.name,
      sabor,
      sizeLabel: size?.name ?? "",
      oz: size?.oz ?? item.fixedOz ?? null,
      toppings: line.toppings,
      quantity: line.quantity,
      unitPrice,
      reference: item.kind === "gratis" ? line.reference.trim() : "",
    });
  }

  const total = cartTotal(preparedLines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity })));

  const needsRate = payments.some((p) => PAYMENT_METHOD_BY_KEY[p.method].currency === "VES") || changeCurrency === "VES";
  let rate = 0;
  if (needsRate) {
    const effective = await getEffectiveRate();
    if (!effective) {
      return {
        error:
          "No hay ninguna tasa de bolívares disponible. Pide al administrador que coloque una tasa manual en Configuración.",
      };
    }
    rate = effective.rate;
  }

  const preparedPayments: { method: PaymentMethodCode; amount: number; amountUSD: number; reference: string }[] = [];
  for (const p of payments) {
    const def = PAYMENT_METHOD_BY_KEY[p.method];
    const reference = p.reference.trim();
    if (def.requiresReference && !reference) {
      return { error: `Anota la referencia del pago (${def.label}).` };
    }
    const amountUSD = def.currency === "VES" ? round2(p.amount / rate) : round2(p.amount);
    preparedPayments.push({ method: p.method, amount: round2(p.amount), amountUSD, reference });
  }

  const paid = round2(preparedPayments.reduce((s, p) => s + p.amountUSD, 0));
  const falta = round2(Math.max(0, total - paid));
  if (falta > 0.01) {
    return {
      error: `Falta cobrar ${formatUSD(falta)}${rate ? ` (${formatVES(round2(falta * rate))})` : ""}.`,
    };
  }
  const sobra = round2(Math.max(0, paid - total));

  let finalChangeCurrency: "USD" | "VES" | null = null;
  let changeAmount: number | null = null;
  let changeAmountUSD: number | null = null;
  if (sobra > 0.01) {
    finalChangeCurrency = changeCurrency === "VES" && rate > 0 ? "VES" : "USD";
    changeAmountUSD = sobra;
    changeAmount = finalChangeCurrency === "VES" ? round2(sobra * rate) : sobra;
  }

  await prisma.$transaction(async (tx) => {
    const sale = await tx.granizadoSale.create({
      data: {
        cashierUserId: session.userId,
        cashierName: session.name,
        tasa: rate,
        totalUSD: total,
        totalVES: rate ? round2(total * rate) : 0,
        changeCurrency: finalChangeCurrency,
        changeAmount,
        changeAmountUSD,
      },
    });
    if (preparedLines.length) {
      await tx.granizadoSaleItem.createMany({
        data: preparedLines.map((l) => ({ ...l, saleId: sale.id })),
      });
    }
    if (preparedPayments.length) {
      await tx.granizadoPayment.createMany({
        data: preparedPayments.map((p) => ({ ...p, saleId: sale.id })),
      });
    }
  });

  revalidatePath("/granizados/ventas");
  revalidatePath("/granizados/cierre");

  return {
    success: {
      total,
      totalVES: rate ? round2(total * rate) : 0,
      cashierName: session.name,
      change:
        sobra > 0.01
          ? { currency: finalChangeCurrency!, amount: changeAmount!, amountUSD: changeAmountUSD! }
          : null,
      seals: sealsCount(preparedLines),
    },
  };
}

export async function voidGranizadoSale(
  saleId: string,
  reason: string
): Promise<{ error?: string; success?: string }> {
  const session = await requireAdmin();
  const trimmed = reason.trim();
  if (!trimmed) return { error: "Escribe el motivo de la anulación." };

  const sale = await prisma.granizadoSale.findUnique({ where: { id: saleId } });
  if (!sale) return { error: "Venta no encontrada." };
  if (sale.voided) return { error: "Esa venta ya estaba anulada." };

  await prisma.granizadoSale.update({
    where: { id: saleId },
    data: { voided: true, voidReason: trimmed, voidedByUserId: session.userId, voidedAt: new Date() },
  });

  revalidatePath("/granizados/ventas");
  revalidatePath("/granizados/cierre");
  return { success: "Venta anulada." };
}

export type ClosingInput = {
  dayStart: string;
  cashierUserId: string | null;
  cashierLabel: string;
  counted: Partial<Record<PaymentMethodCode, number>>;
  notes: string;
};

export async function saveGranizadoClosing(
  input: ClosingInput
): Promise<{ error?: string; success?: string }> {
  const session = await requireAdminOrCashier();
  const countedKeys = (Object.keys(input.counted) as PaymentMethodCode[]).filter(
    (k) => input.counted[k] !== undefined && input.counted[k] !== null
  );
  if (!countedKeys.length) return { error: "Escribe al menos un monto contado." };

  const dayStart = new Date(input.dayStart);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const [sales, expenses] = await Promise.all([
    getSalesForDay(dayStart, dayEnd, input.cashierUserId ?? undefined),
    getExpensesForDay(dayStart, dayEnd, input.cashierUserId ?? undefined),
  ]);
  const expected = subtractExpenses(expectedByMethod(sales), expenses);
  const liveSales = sales.filter((s) => !s.voided);
  const totalUSD = round2(liveSales.reduce((s, sale) => s + sale.totalUSD, 0));

  const balances = countedKeys.every(
    (k) => Math.abs(round2((input.counted[k] ?? 0) - expected[k].amount)) < 0.01
  );

  const expectedJson: Record<string, number> = {};
  const countedJson: Record<string, number> = {};
  for (const m of PAYMENT_METHODS) expectedJson[m.key] = expected[m.key].amount;
  for (const k of countedKeys) countedJson[k] = round2(input.counted[k] ?? 0);

  await prisma.granizadoClosing.create({
    data: {
      dayStart,
      cashierUserId: input.cashierUserId,
      cashierLabel: input.cashierLabel,
      closedByUserId: session.userId,
      saleCount: liveSales.length,
      totalUSD,
      expected: expectedJson,
      counted: countedJson,
      balances,
      notes: input.notes.trim() || null,
    },
  });

  revalidatePath("/granizados/cierre");
  return { success: "Cierre guardado." };
}
