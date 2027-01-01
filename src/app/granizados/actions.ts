"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireAdminOrCashier } from "@/lib/auth";
import { getEffectiveRate } from "@/lib/exchange-rate";
import { notifyAdmin } from "@/lib/notifications";
import { formatDateTime } from "@/lib/inventory";
import { getSalesForDay, expectedByMethod, getExpensesForDay, subtractExpenses } from "./data";
import { buildGranizadoClosingEmailHtml } from "./closing-email-html";
import {
  MENU_ITEM_BY_ID,
  PAYMENT_METHOD_BY_KEY,
  PAYMENT_METHODS,
  SABORES,
  AFTER_SABORES,
  TOPPING_PRICE,
  sizesFor,
  unitPriceFor,
  cartTotal,
  sealsCount,
  round2,
  formatUSD,
  formatVES,
  formatMoney,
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
  hasAlcohol: z.boolean().optional().default(false),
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
    /** Referencia para sumar millas de la Tripulación Wears a esta venta. */
    saleRef: string;
  };
};

export async function registerGranizadoSale(input: RegisterSaleInput): Promise<RegisterSaleResult> {
  const session = await requireAdminOrCashier();
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { cart, payments, changeCurrency } = parsed.data;

  const drinkIds = [...new Set(cart.map((l) => l.productId).filter((id) => !MENU_ITEM_BY_ID[id]))];
  const drinks = drinkIds.length
    ? await prisma.granizadoDrink.findMany({ where: { id: { in: drinkIds } } })
    : [];
  const drinkById = new Map(drinks.map((d) => [d.id, d]));

  const preparedLines: {
    productKey: string;
    category: "SABOR" | "FIRMA" | "ESPECIAL" | "AFTER" | "PROMO" | "BEBIDA";
    name: string;
    sabor: string;
    sizeLabel: string;
    oz: number | null;
    toppings: string[];
    quantity: number;
    unitPrice: number;
    reference: string;
    hasAlcohol: boolean;
  }[] = [];

  const drinkDecrements = new Map<string, number>();

  for (const line of cart) {
    const item = MENU_ITEM_BY_ID[line.productId];
    if (!item) {
      const drink = drinkById.get(line.productId);
      if (!drink || !drink.active) {
        return { error: "Uno de los productos del ticket ya no existe en el menú." };
      }
      const alreadyInTicket = drinkDecrements.get(drink.id) ?? 0;
      if (alreadyInTicket + line.quantity > drink.quantity) {
        return { error: `Solo quedan ${drink.quantity} unidades de ${drink.name}.` };
      }
      drinkDecrements.set(drink.id, alreadyInTicket + line.quantity);
      preparedLines.push({
        productKey: drink.id,
        category: "BEBIDA",
        name: drink.name,
        sabor: "",
        sizeLabel: "",
        oz: null,
        toppings: [],
        quantity: line.quantity,
        unitPrice: drink.price,
        reference: "",
        hasAlcohol: false,
      });
      continue;
    }

    const isGift = item.kind === "gratis" || item.kind === "canje";
    const hasAlcohol = isGift && line.hasAlcohol;

    const validSizes = sizesFor(item, hasAlcohol);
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
    if (isGift) {
      const validSabores = hasAlcohol ? AFTER_SABORES : SABORES;
      if (!validSabores.includes(line.sabor)) {
        return { error: `Elige el sabor de ${item.name}.` };
      }
      sabor = line.sabor;
    } else if (item.kind === "after" && item.liquorOptions) {
      if (!item.liquorOptions.includes(line.sabor)) {
        return { error: `Elige el licor de ${item.name}.` };
      }
      sabor = line.sabor;
    }
    if (item.kind === "gratis" && !line.reference.trim()) {
      return { error: "Anota qué producto Wears compró el cliente (regalo)." };
    }

    const unitPrice = unitPriceFor(item, size, line.toppings, sabor);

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
      hasAlcohol,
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

  let saleId = "";
  try {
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
      saleId = sale.id;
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
      for (const [drinkId, qty] of drinkDecrements) {
        const result = await tx.granizadoDrink.updateMany({
          where: { id: drinkId, quantity: { gte: qty } },
          data: { quantity: { decrement: qty } },
        });
        if (result.count === 0) {
          const drink = drinkById.get(drinkId);
          throw new Error(`Solo quedan ${drink?.quantity ?? 0} unidades de ${drink?.name ?? "esa bebida"}.`);
        }
        await tx.granizadoDrinkMovement.create({
          data: { drinkId, type: "SALE", quantityDelta: -qty, createdByUserId: session.userId },
        });
      }
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo registrar la venta." };
  }

  revalidatePath("/granizados/ventas");
  revalidatePath("/granizados/cierre");
  revalidatePath("/granizados/bebidas");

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
      saleRef: `G:${saleId}`,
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

  const sale = await prisma.granizadoSale.findUnique({
    where: { id: saleId },
    include: { items: { where: { category: "BEBIDA" } } },
  });
  if (!sale) return { error: "Venta no encontrada." };
  if (sale.voided) return { error: "Esa venta ya estaba anulada." };

  await prisma.$transaction(async (tx) => {
    await tx.granizadoSale.update({
      where: { id: saleId },
      data: { voided: true, voidReason: trimmed, voidedByUserId: session.userId, voidedAt: new Date() },
    });
    // Si la venta sumó millas de la Tripulación Wears, se descuentan.
    await tx.crewMilesEntry.deleteMany({ where: { saleRef: `G:${saleId}` } });
    // Las botellas vendidas en la venta anulada vuelven al inventario.
    for (const item of sale.items) {
      await tx.granizadoDrink.update({
        where: { id: item.productKey },
        data: { quantity: { increment: item.quantity } },
      });
      await tx.granizadoDrinkMovement.create({
        data: {
          drinkId: item.productKey,
          type: "ADJUSTMENT",
          quantityDelta: item.quantity,
          note: "Reverso por anulación de venta",
          createdByUserId: session.userId,
        },
      });
    }
  });

  revalidatePath("/granizados/ventas");
  revalidatePath("/granizados/cierre");
  revalidatePath("/granizados/bebidas");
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
  const notes = input.notes.trim() || null;

  const closing = await prisma.granizadoClosing.create({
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
      notes,
    },
  });

  const emailHtml = buildGranizadoClosingEmailHtml({
    cashierLabel: input.cashierLabel,
    closedAtLabel: formatDateTime(closing.createdAt),
    saleCount: liveSales.length,
    totalUSD,
    balances,
    methodRows: PAYMENT_METHODS.map((m) => ({
      label: m.label,
      currency: m.currency,
      expected: expectedJson[m.key],
      counted: countedJson[m.key] ?? null,
      diff: countedJson[m.key] !== undefined ? round2(countedJson[m.key] - expectedJson[m.key]) : null,
    })),
    expenses: expenses.map((e) => ({
      type: e.type,
      description: e.description,
      amountUSD: e.amountUSD,
      methodLabel: PAYMENT_METHOD_BY_KEY[e.paymentMethod].label,
    })),
    notes,
  });
  const emailText = [
    `Cajero: ${input.cashierLabel}`,
    `Cierre: ${formatDateTime(closing.createdAt)}`,
    `Ventas incluidas: ${liveSales.length}`,
    `Total vendido: ${formatUSD(totalUSD)}`,
    `¿Cuadra la caja?: ${balances ? "Sí" : "No"}`,
    "",
    "Esperado vs. contado:",
    ...PAYMENT_METHODS.map((m) => {
      const counted = countedJson[m.key];
      const diff = counted !== undefined ? round2(counted - expectedJson[m.key]) : null;
      const diffLabel =
        diff === null ? "sin contar" : diff === 0 ? "cuadra" : `${diff > 0 ? "sobra" : "falta"} ${formatMoney(Math.abs(diff), m.currency)}`;
      return `- ${m.label}: esperado ${formatMoney(expectedJson[m.key], m.currency)} · contado ${
        counted === undefined ? "—" : formatMoney(counted, m.currency)
      } · ${diffLabel}`;
    }),
    ...(expenses.length
      ? [
          "",
          `Gastos e inversiones del día (${expenses.length}):`,
          ...expenses.map(
            (e, i) =>
              `${i + 1}. ${e.type === "GASTO" ? "Gasto" : "Inversión"}: ${e.description} — ${formatUSD(e.amountUSD)} (${PAYMENT_METHOD_BY_KEY[e.paymentMethod].label})`
          ),
        ]
      : []),
    ...(notes ? ["", `Notas: ${notes}`] : []),
  ].join("\n");

  await notifyAdmin({
    event: "granizado_cash_closing",
    subject: `Cierre de caja — Granizados — ${input.cashierLabel} — ${formatDateTime(closing.createdAt)}`,
    message: emailText,
    whatsappMessage: `${liveSales.length} ventas, total ${formatUSD(totalUSD)}. ¿Cuadra? ${balances ? "Sí" : "No"}.`,
    html: emailHtml,
  });

  revalidatePath("/granizados/cierre");
  return { success: "Cierre guardado." };
}

export type DrinkFormState = { error?: string; success?: string };

const createDrinkSchema = z.object({
  name: z.string().trim().min(2, "Escribe el nombre de la bebida"),
  price: z.coerce.number().positive("El precio debe ser mayor a 0"),
  quantity: z.coerce.number().int().min(0, "La cantidad no puede ser negativa"),
  minStock: z.coerce.number().int().min(0).optional().default(6),
});

/** Agrega una bebida nueva al catálogo de la caja de granizados, con su existencia inicial. */
export async function createGranizadoDrink(
  _prev: DrinkFormState,
  formData: FormData
): Promise<DrinkFormState> {
  const session = await requireAdmin();
  const parsed = createDrinkSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { name, price, quantity, minStock } = parsed.data;

  const existing = await prisma.granizadoDrink.findUnique({ where: { name } });
  if (existing) return { error: "Ya existe una bebida con ese nombre" };

  await prisma.$transaction(async (tx) => {
    const drink = await tx.granizadoDrink.create({ data: { name, price, quantity, minStock } });
    if (quantity > 0) {
      await tx.granizadoDrinkMovement.create({
        data: {
          drinkId: drink.id,
          type: "RECEIVE",
          quantityDelta: quantity,
          note: "Existencia inicial",
          createdByUserId: session.userId,
        },
      });
    }
  });

  revalidatePath("/granizados/bebidas");
  revalidatePath("/granizados");
  return { success: `"${name}" agregada.` };
}

/** Activa/desactiva una bebida (se oculta de la caja, no se borra el historial). */
export async function toggleGranizadoDrinkActive(drinkId: string, active: boolean) {
  await requireAdmin();
  await prisma.granizadoDrink.update({ where: { id: drinkId }, data: { active } });
  revalidatePath("/granizados/bebidas");
  revalidatePath("/granizados");
}

const updateDrinkPriceSchema = z.object({
  price: z.coerce.number().positive("El precio debe ser mayor a 0"),
});

/** Cambia el precio de venta de una bebida (aplica a ventas futuras). */
export async function updateGranizadoDrinkPrice(
  drinkId: string,
  _prev: DrinkFormState,
  formData: FormData
): Promise<DrinkFormState> {
  await requireAdmin();
  const parsed = updateDrinkPriceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  await prisma.granizadoDrink.update({
    where: { id: drinkId },
    data: { price: parsed.data.price },
  });
  revalidatePath("/granizados/bebidas");
  revalidatePath("/granizados");
  return { success: "Precio actualizado" };
}

const drinkMovementSchema = z.object({
  type: z.enum(["RECEIVE", "ADJUSTMENT"]),
  quantityDelta: z.coerce.number().int(),
  note: z.string().optional(),
});

/** Registra una entrada de mercancía o un ajuste de cantidad de una bebida. */
export async function registerGranizadoDrinkMovement(
  drinkId: string,
  _prev: DrinkFormState,
  formData: FormData
): Promise<DrinkFormState> {
  const session = await requireAdmin();
  const parsed = drinkMovementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { type, quantityDelta, note } = parsed.data;
  if (type === "RECEIVE" && quantityDelta <= 0) {
    return { error: "La cantidad que entra debe ser mayor a 0" };
  }
  if (quantityDelta === 0) {
    return { error: "La cantidad no puede ser 0" };
  }

  const drink = await prisma.granizadoDrink.findUnique({ where: { id: drinkId } });
  if (!drink) return { error: "Bebida no encontrada" };
  if (drink.quantity + quantityDelta < 0) {
    return { error: `Solo hay ${drink.quantity} unidades, no se puede restar ${Math.abs(quantityDelta)}.` };
  }

  await prisma.$transaction([
    prisma.granizadoDrink.update({
      where: { id: drinkId },
      data: { quantity: { increment: quantityDelta } },
    }),
    prisma.granizadoDrinkMovement.create({
      data: {
        drinkId,
        type,
        quantityDelta,
        note: note?.trim() || null,
        createdByUserId: session.userId,
      },
    }),
  ]);

  revalidatePath("/granizados/bebidas");
  revalidatePath("/granizados");
  return { success: type === "RECEIVE" ? "Entrada registrada" : "Ajuste registrado" };
}
