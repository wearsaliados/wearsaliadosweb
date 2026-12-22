"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireAdminOrCashier } from "@/lib/auth";
import { getEffectiveRate } from "@/lib/exchange-rate";
import { PAYMENT_METHOD_BY_KEY, round2, type PaymentMethodCode } from "../menu";

export type FormState = { error?: string; success?: string };

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

const expenseSchema = z.object({
  type: z.enum(["GASTO", "INVERSION"]),
  description: z.string().trim().min(2, "Escribe una descripción"),
  paymentMethod: z.enum([
    "EFECTIVO_USD",
    "EFECTIVO_VES",
    "PAGO_MOVIL",
    "PUNTO_VENTA",
    "ZELLE",
    "USDT",
    "BANESCO_PANAMA",
  ]),
  /** En la moneda del método elegido: bolívares si es un método VES, dólares en los demás. */
  amount: z.coerce.number().positive("El monto debe ser mayor a 0"),
});

/** Registra un gasto o inversión pagado con el dinero de la caja de granizados. */
export async function registerGranizadoExpense(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdminOrCashier();
  const parsed = expenseSchema.safeParse({
    type: formData.get("type"),
    description: formData.get("description"),
    paymentMethod: formData.get("paymentMethod"),
    amount: formData.get("amount"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { type, description, paymentMethod, amount } = parsed.data;
  const methodDef = PAYMENT_METHOD_BY_KEY[paymentMethod as PaymentMethodCode];

  let amountUSD: number;
  let amountVES: number | null = null;
  let exchangeRate: number | null = null;
  if (methodDef.currency === "VES") {
    const effective = await getEffectiveRate();
    if (!effective) {
      return {
        error:
          "No hay ninguna tasa de bolívares disponible. Pide al administrador que coloque una tasa manual en Configuración.",
      };
    }
    exchangeRate = effective.rate;
    amountVES = round2(amount);
    amountUSD = round2(amount / effective.rate);
  } else {
    amountUSD = amount;
  }

  let receiptUrl: string | null = null;
  const file = formData.get("receipt");
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      return { error: "La factura debe ser una imagen o un PDF" };
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      return { error: "La factura no puede pesar más de 5 MB" };
    }
    try {
      const blob = await put(`granizado-expenses/${Date.now()}-${file.name}`, file, {
        access: "public",
        addRandomSuffix: true,
      });
      receiptUrl = blob.url;
    } catch (err) {
      return {
        error:
          err instanceof Error ? `No se pudo subir la factura: ${err.message}` : "No se pudo subir la factura",
      };
    }
  }

  await prisma.granizadoExpense.create({
    data: {
      type,
      description,
      paymentMethod,
      amountUSD,
      amountVES,
      exchangeRate,
      receiptUrl,
      cashierUserId: session.userId,
      cashierName: session.name,
    },
  });

  revalidatePath("/granizados/gastos");
  revalidatePath("/granizados/cierre");
  return { success: `${type === "GASTO" ? "Gasto" : "Inversión"} registrado.` };
}

/** Borra un gasto propio registrado hoy en la caja de granizados. */
export async function deleteGranizadoExpense(
  expenseId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma requerida por useActionState
  _prev: FormState
): Promise<FormState> {
  const session = await requireAdminOrCashier();
  const expense = await prisma.granizadoExpense.findUnique({ where: { id: expenseId } });
  if (!expense) return { error: "Gasto no encontrado" };
  if (expense.cashierUserId !== session.userId) {
    return { error: "Solo puedes eliminar un gasto que tú registraste" };
  }

  await prisma.granizadoExpense.delete({ where: { id: expenseId } });
  revalidatePath("/granizados/gastos");
  revalidatePath("/granizados/cierre");
  return { success: "Gasto eliminado" };
}
