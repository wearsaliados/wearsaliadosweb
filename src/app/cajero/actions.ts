"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCashier } from "@/lib/auth";
import { formatUSD, formatVES, formatDate, formatDateTime } from "@/lib/inventory";
import { notifyAdmin, sendCustomerEmail } from "@/lib/notifications";
import { getEffectiveRate } from "@/lib/exchange-rate";
import { getPaymentBreakdown } from "@/lib/sale-payments";
import { buildReceiptHtml, tallaLabel } from "./receipt-html";
import { WEARS_LOGO_ICON_BASE64 } from "./logo-data";
import { buildClosingEmailHtml } from "./closing-email-html";

export type FormState = { error?: string; success?: string; receipt?: Receipt };

export type ReceiptLine = {
  productName: string;
  size: string | null;
  description: string | null;
  unitPrice: number;
  quantity: number;
};

export type Receipt = {
  cashierName: string;
  locationName: string;
  paymentMethod: string;
  date: string;
  lines: ReceiptLine[];
  total: number;
  /** Referencia para sumar millas de la Tripulación Wears a esta venta. */
  saleRef?: string;
};

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  EFECTIVO: "Efectivo",
  BOLIVARES: "Bolívares",
  USDT: "USDT",
  BANESCO_PANAMA: "Banesco Panamá",
  CASHEA: "Cashea",
};

const BOLIVAR_TYPE_LABEL: Record<string, string> = {
  PUNTO_DE_VENTA: "Punto de venta",
  PAGO_MOVIL: "Pago móvil",
  EFECTIVO: "Efectivo",
};

const cartLineSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  unitPrice: z.coerce.number().min(0),
  commissionEligible: z.enum(["true", "false"]).transform((v) => v === "true"),
  sellerId: z.string(),
});

const splitSchema = z.object({
  method: z.enum(["EFECTIVO", "BOLIVARES", "USDT", "BANESCO_PANAMA", "CASHEA"]),
  amountUSD: z.coerce.number().min(0),
  bolivarType: z.union([z.literal(""), z.enum(["PUNTO_DE_VENTA", "PAGO_MOVIL", "EFECTIVO"])]),
  /** Solo CASHEA: en qué moneda pagó el cliente el inicial (amountUSD ya viene convertido a $). */
  casheaCurrency: z.union([z.literal(""), z.enum(["USD", "VES"])]),
  /** Solo CASHEA: lo que queda financiando Cashea, siempre en $. */
  casheaFinancedUSD: z.coerce.number().min(0),
  /** Solo CASHEA: número de orden/referencia que da Cashea. */
  reference: z.string(),
});

const cartSaleSchema = z.object({
  locationId: z.string().min(1),
  lines: z.array(cartLineSchema).min(1, "Agrega al menos un producto"),
  splits: z.array(splitSchema).min(1, "Agrega al menos un método de pago"),
  isOnlineSale: z.enum(["true", "false"]).transform((v) => v === "true"),
});

const AMOUNT_TOLERANCE_USD = 0.01;
const SELLER_COMMISSION_PER_UNIT = 1;

/**
 * Registra una venta directa hecha por el cajero, con uno o varios
 * productos en un mismo ticket (tienda en línea o punto físico).
 */
export async function registerCashierSale(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireCashier();

  const productIds = formData.getAll("productId").map(String);
  const quantities = formData.getAll("quantity").map(String);
  const unitPrices = formData.getAll("unitPrice").map(String);
  const commissionFlags = formData.getAll("commissionEligible").map(String);
  const sellerIds = formData.getAll("sellerId").map(String);
  const lines = productIds.map((productId, i) => ({
    productId,
    quantity: quantities[i],
    unitPrice: unitPrices[i],
    commissionEligible: commissionFlags[i],
    sellerId: sellerIds[i] || "",
  }));

  const splitMethods = formData.getAll("splitMethod").map(String);
  const splitAmountsUSD = formData.getAll("splitAmountUSD").map(String);
  const splitBolivarTypes = formData.getAll("splitBolivarType").map(String);
  const splitCasheaCurrencies = formData.getAll("splitCasheaCurrency").map(String);
  const splitCasheaFinancedUSDs = formData.getAll("splitCasheaFinancedUSD").map(String);
  const splitReferences = formData.getAll("splitReference").map(String);
  const splits = splitMethods.map((method, i) => ({
    method,
    amountUSD: splitAmountsUSD[i] || "0",
    bolivarType: splitBolivarTypes[i] || "",
    casheaCurrency: splitCasheaCurrencies[i] || "",
    casheaFinancedUSD: splitCasheaFinancedUSDs[i] || "0",
    reference: splitReferences[i] || "",
  }));

  const parsed = cartSaleSchema.safeParse({
    locationId: formData.get("locationId"),
    lines,
    splits,
    isOnlineSale: formData.get("isOnlineSale"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { locationId, lines: cartLines, splits: rawSplits, isOnlineSale } = parsed.data;

  const location = await prisma.location.findUnique({ where: { id: locationId } });
  if (!location || location.type !== "STORE") {
    return { error: "Elige un punto físico" };
  }

  const [items, cashier, activeSellers, cartProducts] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: { locationId: location.id, productId: { in: cartLines.map((l) => l.productId) } },
      include: { product: true },
    }),
    prisma.cashier.findUnique({ where: { id: session.cashierId } }),
    prisma.seller.findMany({ where: { active: true } }),
    prisma.product.findMany({ where: { id: { in: cartLines.map((l) => l.productId) } } }),
  ]);
  if (!cashier) return { error: "Cajero no encontrado" };
  const validSellerIds = new Set(activeSellers.map((s) => s.id));

  const itemByProduct = new Map(items.map((i) => [i.productId, i]));
  const productById = new Map(cartProducts.map((p) => [p.id, p]));

  // Junta líneas del mismo producto (por si se agregó dos veces) antes de validar stock.
  const merged = new Map<
    string,
    { quantity: number; unitPrice: number; commissionEligible: boolean; sellerId: string }
  >();
  for (const line of cartLines) {
    const current = merged.get(line.productId);
    if (current) {
      current.quantity += line.quantity;
      current.commissionEligible = current.commissionEligible || line.commissionEligible;
      current.sellerId = current.sellerId || line.sellerId;
    } else {
      merged.set(line.productId, { ...line });
    }
  }

  for (const [productId, line] of merged) {
    const product = productById.get(productId);
    if (!product) {
      return { error: "Producto no encontrado" };
    }
    // Los servicios (ej. grabado láser) no tienen inventario que validar.
    if (!product.isService) {
      const item = itemByProduct.get(productId);
      if (!item || item.quantity < line.quantity) {
        return {
          error: `Solo hay ${item?.quantity ?? 0} unidades disponibles de ${product.name} en ${location.name}`,
        };
      }
    }
    if (line.commissionEligible && !validSellerIds.has(line.sellerId)) {
      return {
        error: `Elige el vendedor que hizo la venta de ${product.name}`,
      };
    }
  }

  const total = [...merged.values()].reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  // Si algún pago es en bolívares (o el inicial de Cashea se pagó en
  // bolívares), hace falta la tasa vigente para mostrar y guardar a cuántos
  // bolívares equivale lo que el cajero cobró en dólares.
  const needsRate = rawSplits.some(
    (s) => s.method === "BOLIVARES" || (s.method === "CASHEA" && s.casheaCurrency === "VES")
  );
  const effectiveRate = needsRate ? await getEffectiveRate() : null;
  if (needsRate && !effectiveRate) {
    return {
      error:
        "No hay ninguna tasa de bolívares disponible. Pide al administrador que coloque una tasa manual en Configuración.",
    };
  }
  const missingBolivarType = rawSplits.some(
    (s) =>
      (s.method === "BOLIVARES" || (s.method === "CASHEA" && s.casheaCurrency === "VES")) &&
      s.bolivarType === ""
  );
  if (missingBolivarType) {
    return { error: "Elige si el pago en bolívares fue por punto de venta o pago móvil." };
  }
  const missingCasheaReference = rawSplits.some(
    (s) => s.method === "CASHEA" && !s.reference.trim()
  );
  if (missingCasheaReference) {
    return { error: "Anota el número de orden/referencia de Cashea." };
  }

  const finalSplits = rawSplits.map((s) => {
    if (s.method === "BOLIVARES") {
      const rate = effectiveRate!.rate;
      return {
        method: s.method,
        amountUSD: s.amountUSD,
        amountVES: Math.round(s.amountUSD * rate * 100) / 100,
        exchangeRate: rate,
        bolivarType: s.bolivarType as "PUNTO_DE_VENTA" | "PAGO_MOVIL",
        casheaFinancedUSD: null as number | null,
        reference: null as string | null,
      };
    }
    if (s.method === "CASHEA") {
      const isVES = s.casheaCurrency === "VES";
      const rate = isVES ? effectiveRate!.rate : null;
      return {
        method: s.method,
        amountUSD: s.amountUSD,
        amountVES: isVES ? Math.round(s.amountUSD * rate! * 100) / 100 : null,
        exchangeRate: rate,
        bolivarType: (isVES ? s.bolivarType : "EFECTIVO") as
          | "PUNTO_DE_VENTA"
          | "PAGO_MOVIL"
          | "EFECTIVO",
        casheaFinancedUSD: s.casheaFinancedUSD,
        reference: s.reference.trim(),
      };
    }
    return {
      method: s.method,
      amountUSD: s.amountUSD,
      amountVES: null,
      exchangeRate: null,
      bolivarType: null,
      casheaFinancedUSD: null as number | null,
      reference: null as string | null,
    };
  });

  const splitTotal = finalSplits.reduce(
    (s, p) => s + p.amountUSD + (p.casheaFinancedUSD ?? 0),
    0
  );
  if (Math.abs(splitTotal - total) > AMOUNT_TOLERANCE_USD) {
    return {
      error: `La suma de los pagos (${formatUSD(splitTotal)}) no coincide con el total de la venta (${formatUSD(
        total
      )}).`,
    };
  }

  const groupId = randomUUID();
  const singleMethod = finalSplits.length === 1 ? finalSplits[0].method : null;
  const receiptLines: ReceiptLine[] = [];

  await prisma.$transaction(async (tx) => {
    for (const [productId, line] of merged) {
      const product = productById.get(productId)!;
      const item = itemByProduct.get(productId);
      const commissionAmount = line.commissionEligible ? cashier.commissionPerSale : 0;
      const sellerCommission = line.commissionEligible ? line.quantity * SELLER_COMMISSION_PER_UNIT : 0;

      if (!product.isService && item) {
        await tx.inventoryItem.update({
          where: { id: item.id },
          data: { quantity: { decrement: line.quantity } },
        });
      }
      const sale = await tx.sale.create({
        data: {
          allyId: null,
          locationId,
          productId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          unitCost: item?.unitCost ?? product.cost,
          paymentMethod: singleMethod,
          groupId,
          commissionEligible: line.commissionEligible,
          commissionAmount,
          sellerId: line.commissionEligible ? line.sellerId : null,
          sellerCommission,
          createdByUserId: session.userId,
          isOnlineSale,
        },
      });
      if (!product.isService && item) {
        await tx.inventoryMovement.create({
          data: {
            inventoryItemId: item.id,
            type: "SALE",
            quantityDelta: -line.quantity,
            note: "Venta directa",
            saleId: sale.id,
            createdByUserId: session.userId,
          },
        });
      }

      receiptLines.push({
        productName: product.name,
        size: product.size,
        description: product.description,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
      });
    }

    for (const split of finalSplits) {
      await tx.salePayment.create({
        data: {
          saleGroupId: groupId,
          method: split.method,
          amountUSD: split.amountUSD,
          amountVES: split.amountVES,
          exchangeRate: split.exchangeRate,
          bolivarType: split.bolivarType,
          casheaFinancedUSD: split.casheaFinancedUSD,
          reference: split.reference,
          createdByUserId: session.userId,
        },
      });
    }
  });

  revalidatePath("/cajero");
  revalidatePath("/cajero/caja");
  revalidatePath("/cajero/inventario");
  revalidatePath("/admin");
  revalidatePath("/admin/movimientos");
  revalidatePath("/admin/inventario");
  revalidatePath("/admin/ventas");
  revalidatePath("/admin/vendedores");

  const paymentSummary = finalSplits
    .map((s) => {
      if (s.method === "BOLIVARES") {
        const sub = s.bolivarType ? ` — ${BOLIVAR_TYPE_LABEL[s.bolivarType]}` : "";
        return `${PAYMENT_METHOD_LABEL[s.method]}${sub} ${formatUSD(s.amountUSD)} (${formatVES(s.amountVES!)})`;
      }
      if (s.method === "CASHEA") {
        const vesPart = s.amountVES != null ? ` (${formatVES(s.amountVES)})` : "";
        return `Cashea: inicial ${formatUSD(s.amountUSD)}${vesPart} + financiado ${formatUSD(
          s.casheaFinancedUSD ?? 0
        )} (Ref. ${s.reference})`;
      }
      return `${PAYMENT_METHOD_LABEL[s.method] ?? s.method} ${formatUSD(s.amountUSD)}`;
    })
    .join(" + ");

  return {
    success: `Venta registrada por ${formatUSD(total)}.`,
    receipt: {
      cashierName: cashier.name,
      locationName: isOnlineSale ? `${location.name} (venta en línea)` : location.name,
      paymentMethod: paymentSummary,
      date: new Date().toISOString(),
      lines: receiptLines,
      total,
      saleRef: `C:${groupId}`,
    },
  };
}

const allyTransferSchema = z.object({
  allyId: z.string().min(1, "Elige el aliado comercial"),
  productId: z.string().min(1),
  quantity: z.coerce.number().int().positive("La cantidad debe ser mayor a 0"),
});

/**
 * En vez de una venta, entrega mercancía del punto físico principal a un
 * aliado comercial (a consignación) — lo hace el cajero, pero queda
 * registrado con su nombre igual que cualquier otra transferencia.
 */
export async function transferToAllyByCashier(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireCashier();
  const parsed = allyTransferSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { allyId, productId, quantity } = parsed.data;

  const [fromLocation, ally, cashier, product] = await Promise.all([
    prisma.location.findFirst({ where: { type: "STORE" }, orderBy: { name: "asc" } }),
    prisma.ally.findUnique({ where: { id: allyId }, include: { location: true } }),
    prisma.cashier.findUnique({ where: { id: session.cashierId } }),
    prisma.product.findUnique({ where: { id: productId } }),
  ]);
  if (!fromLocation) return { error: "No se encontró el punto físico principal" };
  if (!ally || !ally.location) return { error: "Aliado no encontrado o sin ubicación asignada" };
  if (!cashier) return { error: "Cajero no encontrado" };
  if (!product) return { error: "Producto no encontrado" };

  const fromItem = await prisma.inventoryItem.findUnique({
    where: { productId_locationId: { productId, locationId: fromLocation.id } },
  });
  if (!fromItem || fromItem.quantity < quantity) {
    return {
      error: `Solo hay ${fromItem?.quantity ?? 0} unidades disponibles en ${fromLocation.name}`,
    };
  }

  const unitCost = product.cost;
  const allyLocationId = ally.location.id;

  await prisma.$transaction(async (tx) => {
    await tx.inventoryItem.update({
      where: { id: fromItem.id },
      data: { quantity: { decrement: quantity } },
    });
    await tx.inventoryMovement.create({
      data: {
        inventoryItemId: fromItem.id,
        type: "TRANSFER_OUT",
        quantityDelta: -quantity,
        note: `Entregado a aliado: ${ally.businessName} — registrado por el cajero ${cashier.name}`,
        createdByUserId: session.userId,
      },
    });

    const toItem = await tx.inventoryItem.upsert({
      where: { productId_locationId: { productId, locationId: allyLocationId } },
      update: { quantity: { increment: quantity } },
      create: {
        productId,
        locationId: allyLocationId,
        quantity,
        acquisitionType: "CONSIGNMENT",
        unitCost,
      },
    });
    await tx.inventoryMovement.create({
      data: {
        inventoryItemId: toItem.id,
        type: "TRANSFER_IN",
        quantityDelta: quantity,
        note: `Recibido de ${fromLocation.name} — registrado por el cajero ${cashier.name}`,
        createdByUserId: session.userId,
      },
    });
    await tx.ledgerEntry.create({
      data: {
        allyId: ally.id,
        type: "CONSIGNMENT_CHARGE",
        amount: quantity * unitCost,
        description: `Mercancía a consignación (registrado por el cajero ${cashier.name}): ${product.name} x${quantity}`,
      },
    });
  });

  revalidatePath("/cajero");
  revalidatePath("/cajero/inventario");
  revalidatePath("/admin");
  revalidatePath("/admin/movimientos");
  revalidatePath("/admin/inventario");
  revalidatePath("/admin/aliados");
  revalidatePath(`/admin/aliados/${ally.id}`);
  return {
    success: `Transferidas ${quantity} unidades de ${product.name} a ${ally.businessName}.`,
  };
}

const receiptEmailSchema = z.object({
  to: z.string().email("Correo inválido"),
});

/** Envía el comprobante de una venta recién registrada al correo del cliente. */
export async function sendReceiptEmailAction(
  receiptJson: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireCashier();
  const parsed = receiptEmailSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Correo inválido" };
  }

  let receipt: Receipt;
  try {
    receipt = JSON.parse(receiptJson);
  } catch {
    return { error: "No se pudo leer el comprobante" };
  }

  const lines = receipt.lines.map((l) => {
    const talla = tallaLabel(l.size, l.productName);
    return `${l.productName}${talla ? ` — ${talla}` : ""} x${l.quantity} — ${formatUSD(
      l.unitPrice * l.quantity
    )}`;
  });
  const text = [
    "Gracias por tu compra en Wears — Cueroswears.com",
    "",
    `Fecha: ${formatDateTime(new Date(receipt.date))}`,
    `Atendido por: ${receipt.cashierName}`,
    `Ubicación: ${receipt.locationName}`,
    "",
    ...lines,
    "",
    `Total: ${formatUSD(receipt.total)}`,
    `Método de pago: ${receipt.paymentMethod}`,
  ].join("\n");

  const sent = await sendCustomerEmail({
    to: parsed.data.to,
    subject: "Tu comprobante de compra — Wears",
    text,
    html: buildReceiptHtml(receipt, { logoSrc: "cid:wearslogo" }),
    attachments: [
      {
        filename: "wears-logo.png",
        content: Buffer.from(WEARS_LOGO_ICON_BASE64, "base64"),
        cid: "wearslogo",
      },
    ],
  });
  if (!sent.ok) {
    return { error: sent.error ?? "No se pudo enviar el correo" };
  }
  return { success: `Comprobante enviado a ${parsed.data.to}` };
}

const reverseSchema = z.object({
  newProductId: z.string().min(1, "Elige el modelo y la talla por el que se hizo el cambio"),
  note: z.string().optional(),
});

/**
 * Reversa una venta por cambio de talla o modelo: devuelve la unidad
 * original al inventario y descuenta el producto nuevo entregado, sin
 * afectar los ingresos (es el mismo pago, solo cambió el producto). El
 * cajero solo puede reversar ventas que él mismo registró.
 */
export async function reverseCashierSaleMovement(
  movementId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireCashier();
  const parsed = reverseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { newProductId, note } = parsed.data;

  const movement = await prisma.inventoryMovement.findUnique({
    where: { id: movementId },
    include: { inventoryItem: { include: { product: true, location: true } } },
  });
  if (!movement || movement.type !== "SALE" || movement.inventoryItem.location.type === "ALLY") {
    return { error: "Ese movimiento no se puede reversar" };
  }
  if (movement.createdByUserId !== session.userId) {
    return { error: "Solo puedes reversar una venta que tú registraste" };
  }
  if (movement.reversedAt) {
    return { error: "Ese movimiento ya fue reversado" };
  }

  const quantity = Math.abs(movement.quantityDelta);
  const locationId = movement.inventoryItem.locationId;

  const newItem = await prisma.inventoryItem.findUnique({
    where: { productId_locationId: { productId: newProductId, locationId } },
    include: { product: true },
  });
  if (!newItem) {
    return { error: "Ese producto no tiene inventario en esta ubicación" };
  }
  if (newItem.quantity < quantity) {
    return {
      error: `Solo hay ${newItem.quantity} unidades disponibles de ${newItem.product.name}`,
    };
  }

  const detail = note ? `: ${note}` : "";

  await prisma.$transaction([
    prisma.inventoryItem.update({
      where: { id: movement.inventoryItemId },
      data: { quantity: { increment: quantity } },
    }),
    prisma.inventoryMovement.create({
      data: {
        inventoryItemId: movement.inventoryItemId,
        type: "ADJUSTMENT",
        quantityDelta: quantity,
        note: `Cambio de talla — regresa ${movement.inventoryItem.product.name}${detail}`,
        createdByUserId: session.userId,
      },
    }),
    prisma.inventoryItem.update({
      where: { id: newItem.id },
      data: { quantity: { decrement: quantity } },
    }),
    prisma.inventoryMovement.create({
      data: {
        inventoryItemId: newItem.id,
        type: "ADJUSTMENT",
        quantityDelta: -quantity,
        note: `Cambio de talla — entrega ${newItem.product.name} (reemplaza ${movement.inventoryItem.product.name})${detail}`,
        createdByUserId: session.userId,
      },
    }),
    prisma.inventoryMovement.update({
      where: { id: movementId },
      data: { reversedAt: new Date() },
    }),
  ]);

  revalidatePath("/cajero");
  revalidatePath("/cajero/inventario");
  revalidatePath("/admin");
  revalidatePath("/admin/movimientos");
  revalidatePath("/admin/inventario");
  return {
    success: `Cambio registrado: ${movement.inventoryItem.product.name} → ${newItem.product.name}.`,
  };
}

/**
 * Cierra caja: junta todas las ventas del cajero que aún no se han
 * reportado, calcula los totales y envía el reporte al correo y WhatsApp
 * del administrador. Se puede repetir en el día — cada cierre solo incluye
 * lo vendido desde el cierre anterior.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma requerida por useActionState
export async function closeCashRegister(_prev: FormState): Promise<FormState> {
  const session = await requireCashier();

  const [cashier, pendingSales, pendingExpenses] = await Promise.all([
    prisma.cashier.findUnique({ where: { id: session.cashierId } }),
    prisma.sale.findMany({
      where: { createdByUserId: session.userId, cashClosingId: null },
      include: { product: true, location: true },
      orderBy: { saleDate: "asc" },
    }),
    prisma.cashExpense.findMany({
      where: { cashierUserId: session.userId, cashClosingId: null },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  if (!cashier) return { error: "Cajero no encontrado" };
  if (pendingSales.length === 0 && pendingExpenses.length === 0) {
    return { error: "No hay ventas ni gastos nuevos para cerrar." };
  }

  const totalUSD = pendingSales.reduce((s, sale) => s + sale.quantity * sale.unitPrice, 0);
  const commissionTotal = pendingSales.reduce((s, sale) => s + sale.commissionAmount, 0);
  const { totalByMethod, labelByGroupId } = await getPaymentBreakdown(
    pendingSales,
    (method) => PAYMENT_METHOD_LABEL[method] ?? method
  );

  const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

  // Cashea: lo financiado de este cierre (no es dinero de esta caja, ya
  // viene en totalByMethod.CASHEA.casheaFinanced) y el saldo total que
  // Cashea debe (histórico, de todas las cajas).
  const casheaFinancedToday = round2(totalByMethod["CASHEA"]?.casheaFinanced ?? 0);
  const [casheaFinancedAllAgg, casheaSettledAllAgg] = await Promise.all([
    prisma.salePayment.aggregate({
      where: { method: "CASHEA" },
      _sum: { casheaFinancedUSD: true },
    }),
    prisma.casheaSettlement.aggregate({ _sum: { amountUSD: true } }),
  ]);
  const casheaPendingTotal = round2(
    (casheaFinancedAllAgg._sum.casheaFinancedUSD ?? 0) - (casheaSettledAllAgg._sum.amountUSD ?? 0)
  );
  const expenseTotal = round2(pendingExpenses.reduce((s, e) => s + e.amountUSD, 0));
  const expensesByMethod: Record<string, { amountUSD: number; amountVES: number }> = {};
  for (const e of pendingExpenses) {
    const cur = expensesByMethod[e.paymentMethod] ?? { amountUSD: 0, amountVES: 0 };
    cur.amountUSD = round2(cur.amountUSD + e.amountUSD);
    cur.amountVES = round2(cur.amountVES + (e.amountVES ?? 0));
    expensesByMethod[e.paymentMethod] = cur;
  }
  const methodKeys = new Set([...Object.keys(totalByMethod), ...Object.keys(expensesByMethod)]);
  const totalByMethodWithExpenses: Record<
    string,
    {
      total: number;
      count: number;
      totalVES: number;
      byBolivarType?: Record<string, { total: number; count: number; totalVES: number }>;
      expenses: number;
      expensesVES: number;
      net: number;
    }
  > = {};
  for (const key of methodKeys) {
    const sales = totalByMethod[key] ?? { total: 0, count: 0, totalVES: 0 };
    const exp = expensesByMethod[key] ?? { amountUSD: 0, amountVES: 0 };
    totalByMethodWithExpenses[key] = {
      ...sales,
      expenses: exp.amountUSD,
      expensesVES: exp.amountVES,
      net: round2(sales.total - exp.amountUSD),
    };
  }

  // Punto de venta y pago móvil combinados de todos los métodos que los
  // usan (Bolívares y Cashea), para cuadrar cada terminal/cuenta sin tener
  // que sumar manualmente tarjeta por tarjeta.
  const combinedByBolivarType = new Map<string, { total: number; totalVES: number; count: number }>();
  for (const v of Object.values(totalByMethod)) {
    if (!v.byBolivarType) continue;
    for (const [type, sv] of Object.entries(v.byBolivarType)) {
      const cur = combinedByBolivarType.get(type) ?? { total: 0, totalVES: 0, count: 0 };
      cur.total = round2(cur.total + sv.total);
      cur.totalVES = round2(cur.totalVES + sv.totalVES);
      cur.count += sv.count;
      combinedByBolivarType.set(type, cur);
    }
  }
  // El inicial de Cashea pagado en efectivo también es dinero físico en
  // caja: se suma al total de Efectivo normal (solo si hubo algo así en
  // este cierre; si no, no se agrega una fila "Efectivo" duplicada).
  const combinedEfectivo = combinedByBolivarType.get("EFECTIVO");
  const baseEfectivo = totalByMethod["EFECTIVO"];
  if (combinedEfectivo && baseEfectivo) {
    combinedEfectivo.total = round2(combinedEfectivo.total + baseEfectivo.total);
    combinedEfectivo.totalVES = round2(combinedEfectivo.totalVES + baseEfectivo.totalVES);
    combinedEfectivo.count += baseEfectivo.count;
  }
  const bolivarTypeTotals = [...combinedByBolivarType.entries()].map(([type, sv]) => ({
    label: BOLIVAR_TYPE_LABEL[type] ?? type,
    total: sv.total,
    totalVES: sv.totalVES,
    count: sv.count,
  }));

  const closing = await prisma.$transaction(async (tx) => {
    const created = await tx.cashClosing.create({
      data: {
        cashierUserId: session.userId,
        saleCount: pendingSales.length,
        totalUSD,
        totalByMethod: totalByMethodWithExpenses,
        commissionTotal,
        expenseTotal,
      },
    });
    await tx.sale.updateMany({
      where: { id: { in: pendingSales.map((s) => s.id) } },
      data: { cashClosingId: created.id },
    });
    if (pendingExpenses.length) {
      await tx.cashExpense.updateMany({
        where: { id: { in: pendingExpenses.map((e) => e.id) } },
        data: { cashClosingId: created.id },
      });
    }
    return created;
  });

  const methodLines = Object.entries(totalByMethodWithExpenses).flatMap(([method, raw]) => {
    const v = raw as {
      total: number;
      count: number;
      totalVES: number;
      expenses: number;
      expensesVES: number;
      net: number;
      byBolivarType?: Record<string, { total: number; count: number; totalVES: number }>;
    };
    const vesPart = v.totalVES > 0 ? ` — ${formatVES(v.totalVES)}` : "";
    const mainLine = `- ${PAYMENT_METHOD_LABEL[method] ?? method}: ${formatUSD(v.total)}${vesPart} (${v.count} pago${v.count === 1 ? "" : "s"})`;
    const subLines = Object.entries(v.byBolivarType ?? {}).map(([type, sv]) => {
      const subVesPart = sv.totalVES > 0 ? ` — ${formatVES(sv.totalVES)}` : "";
      return `    · ${BOLIVAR_TYPE_LABEL[type] ?? type}: ${formatUSD(sv.total)}${subVesPart} (${sv.count} pago${sv.count === 1 ? "" : "s"})`;
    });
    const expenseLine =
      v.expenses > 0
        ? `    · Gastos/inversiones: -${formatUSD(v.expenses)}${v.expensesVES > 0 ? ` (-${formatVES(v.expensesVES)})` : ""} → neto ${formatUSD(v.net)}`
        : null;
    const casheaLine =
      method === "CASHEA" && casheaFinancedToday > 0
        ? `    · Financiado por Cashea (no es dinero de esta caja): ${formatUSD(casheaFinancedToday)}`
        : null;
    return [mainLine, ...subLines, ...(expenseLine ? [expenseLine] : []), ...(casheaLine ? [casheaLine] : [])];
  });
  const detailLines = pendingSales.map((s, i) => {
    const label = s.groupId ? labelByGroupId.get(s.groupId) : undefined;
    return `${i + 1}. ${s.product.name} x${s.quantity} — ${formatUSD(s.quantity * s.unitPrice)} — ${
      label ?? PAYMENT_METHOD_LABEL[s.paymentMethod ?? "EFECTIVO"]
    } (${s.location.name}${s.isOnlineSale ? " · en línea" : ""})`;
  });
  const expenseLines = pendingExpenses.map(
    (e, i) =>
      `${i + 1}. ${e.type === "GASTO" ? "Gasto" : "Inversión"}: ${e.description} — ${formatUSD(e.amountUSD)} (${PAYMENT_METHOD_LABEL[e.paymentMethod] ?? e.paymentMethod})`
  );

  const emailMessage = [
    `Cajero: ${cashier.name}`,
    `Cierre: ${formatDateTime(closing.closedAt)}`,
    `Ventas incluidas: ${pendingSales.length}`,
    `Total vendido: ${formatUSD(totalUSD)}`,
    "",
    "Por método de pago:",
    ...methodLines,
    ...(bolivarTypeTotals.length
      ? [
          "",
          "Punto de venta / pago móvil (todos los métodos):",
          ...bolivarTypeTotals.map(
            (b) =>
              `- ${b.label}: ${formatUSD(b.total)}${b.totalVES > 0 ? ` — ${formatVES(b.totalVES)}` : ""} (${b.count} pago${b.count === 1 ? "" : "s"})`
          ),
        ]
      : []),
    "",
    `Comisión de esta caja: ${formatUSD(commissionTotal)}`,
    ...(pendingExpenses.length
      ? ["", `Gastos e inversiones (${pendingExpenses.length}): -${formatUSD(expenseTotal)}`, ...expenseLines]
      : []),
    ...(casheaPendingTotal > 0 ? ["", `Cashea nos debe en total: ${formatUSD(casheaPendingTotal)}`] : []),
    "",
    "Detalle:",
    ...detailLines,
  ].join("\n");

  const methodSummary = Object.entries(totalByMethodWithExpenses)
    .map(([method, raw]) => {
      const v = raw as { total: number; totalVES: number; net: number };
      return `${PAYMENT_METHOD_LABEL[method] ?? method} ${formatUSD(v.net)}${
        v.totalVES > 0 ? ` (${formatVES(v.totalVES)})` : ""
      }`;
    })
    .join(", ");
  const bolivarTypeSummary = bolivarTypeTotals
    .map((b) => `${b.label} total ${formatUSD(b.total)}`)
    .join(", ");
  const whatsappMessage = `${pendingSales.length} ventas, total ${formatUSD(totalUSD)}${
    expenseTotal > 0 ? `, gastos -${formatUSD(expenseTotal)}` : ""
  }, comisión ${formatUSD(commissionTotal)}. ${methodSummary}${
    bolivarTypeSummary ? `. ${bolivarTypeSummary}` : ""
  }`;

  const emailHtml = buildClosingEmailHtml({
    cashierName: cashier.name,
    closedAtLabel: formatDateTime(closing.closedAt),
    saleCount: pendingSales.length,
    totalUSD,
    methodRows: Object.entries(totalByMethodWithExpenses).map(([method, raw]) => {
      const v = raw as {
        total: number;
        count: number;
        totalVES: number;
        expenses: number;
        expensesVES: number;
        net: number;
        byBolivarType?: Record<string, { total: number; count: number; totalVES: number }>;
      };
      return {
        label: PAYMENT_METHOD_LABEL[method] ?? method,
        total: v.total,
        totalVES: v.totalVES,
        count: v.count,
        byBolivarType: v.byBolivarType
          ? Object.entries(v.byBolivarType).map(([type, sv]) => ({
              label: BOLIVAR_TYPE_LABEL[type] ?? type,
              total: sv.total,
              totalVES: sv.totalVES,
              count: sv.count,
            }))
          : undefined,
        expenses: v.expenses,
        expensesVES: v.expensesVES,
        net: v.net,
        casheaFinanced: method === "CASHEA" ? casheaFinancedToday : undefined,
      };
    }),
    commissionTotal,
    expenseTotal,
    casheaPendingTotal,
    bolivarTypeTotals,
    expenses: pendingExpenses.map((e) => ({
      type: e.type,
      description: e.description,
      amountUSD: e.amountUSD,
      methodLabel: PAYMENT_METHOD_LABEL[e.paymentMethod] ?? e.paymentMethod,
    })),
    details: pendingSales.map((s) => ({
      productName: s.product.name,
      quantity: s.quantity,
      total: s.quantity * s.unitPrice,
      paymentLabel:
        (s.groupId && labelByGroupId.get(s.groupId)) ?? PAYMENT_METHOD_LABEL[s.paymentMethod ?? "EFECTIVO"],
      locationName: s.location.name,
      isOnlineSale: s.isOnlineSale,
    })),
  });

  await notifyAdmin({
    event: "cash_closing",
    subject: `Cierre de caja — ${cashier.name} — ${formatDate(closing.closedAt)}`,
    message: emailMessage,
    whatsappMessage,
    html: emailHtml,
  });

  revalidatePath("/cajero/caja");
  revalidatePath("/cajero/gastos");
  return {
    success: `Caja cerrada: ${pendingSales.length} ventas por ${formatUSD(totalUSD)}${
      expenseTotal > 0 ? `, gastos/inversiones -${formatUSD(expenseTotal)}` : ""
    }. Se envió el reporte.`,
  };
}
