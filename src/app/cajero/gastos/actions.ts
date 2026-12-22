"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireCashier } from "@/lib/auth";
import { getEffectiveRate } from "@/lib/exchange-rate";

export type FormState = { error?: string; success?: string };

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

const expenseSchema = z.object({
  type: z.enum(["GASTO", "INVERSION"]),
  description: z.string().trim().min(2, "Escribe una descripción"),
  paymentMethod: z.enum(["EFECTIVO", "BOLIVARES", "USDT", "BANESCO_PANAMA"]),
  /** En la moneda del método elegido: bolívares si paymentMethod es BOLIVARES, dólares en los demás. */
  amount: z.coerce.number().positive("El monto debe ser mayor a 0"),
});

/** Registra un gasto o inversión pagado con el dinero de esta caja. */
export async function registerCashExpense(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireCashier();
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

  let amountUSD: number;
  let amountVES: number | null = null;
  let exchangeRate: number | null = null;
  if (paymentMethod === "BOLIVARES") {
    const effective = await getEffectiveRate();
    if (!effective) {
      return {
        error:
          "No hay ninguna tasa de bolívares disponible. Pide al administrador que coloque una tasa manual en Configuración.",
      };
    }
    exchangeRate = effective.rate;
    amountVES = Math.round(amount * 100) / 100;
    amountUSD = Math.round((amount / effective.rate) * 100) / 100;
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
      const blob = await put(`cash-expenses/${Date.now()}-${file.name}`, file, {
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

  await prisma.cashExpense.create({
    data: {
      type,
      description,
      paymentMethod,
      amountUSD,
      amountVES,
      exchangeRate,
      receiptUrl,
      cashierUserId: session.userId,
    },
  });

  revalidatePath("/cajero/gastos");
  revalidatePath("/cajero/caja");
  revalidatePath("/admin/cajeros");
  return { success: `${type === "GASTO" ? "Gasto" : "Inversión"} registrado.` };
}

/** Borra un gasto propio que todavía no se incluyó en ningún cierre de caja. */
export async function deleteCashExpense(
  expenseId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- firma requerida por useActionState
  _prev: FormState
): Promise<FormState> {
  const session = await requireCashier();
  const expense = await prisma.cashExpense.findUnique({ where: { id: expenseId } });
  if (!expense) return { error: "Gasto no encontrado" };
  if (expense.cashierUserId !== session.userId) {
    return { error: "Solo puedes eliminar un gasto que tú registraste" };
  }
  if (expense.cashClosingId) {
    return { error: "Ese gasto ya quedó incluido en un cierre de caja" };
  }

  await prisma.cashExpense.delete({ where: { id: expenseId } });
  revalidatePath("/cajero/gastos");
  revalidatePath("/cajero/caja");
  return { success: "Gasto eliminado" };
}
