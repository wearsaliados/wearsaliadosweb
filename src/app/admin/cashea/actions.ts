"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export type FormState = { error?: string; success?: string };

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

const settlementSchema = z.object({
  amountUSD: z.coerce.number().positive("El monto debe ser mayor a 0"),
  note: z.string().optional(),
});

/** Registra un pago/depósito que hace Cashea para saldar (total o parcialmente) lo que financió. */
export async function registerCasheaSettlement(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const session = await requireAdmin();
  const parsed = settlementSchema.safeParse({
    amountUSD: formData.get("amountUSD"),
    note: formData.get("note"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  let receiptUrl: string | null = null;
  const file = formData.get("receipt");
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      return { error: "El comprobante debe ser una imagen o un PDF" };
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      return { error: "El comprobante no puede pesar más de 5 MB" };
    }
    try {
      const blob = await put(`cashea-settlements/${Date.now()}-${file.name}`, file, {
        access: "public",
        addRandomSuffix: true,
      });
      receiptUrl = blob.url;
    } catch (err) {
      return {
        error:
          err instanceof Error
            ? `No se pudo subir el comprobante: ${err.message}`
            : "No se pudo subir el comprobante",
      };
    }
  }

  await prisma.casheaSettlement.create({
    data: {
      amountUSD: parsed.data.amountUSD,
      note: parsed.data.note?.trim() || null,
      receiptUrl,
      createdByUserId: session.userId,
    },
  });

  revalidatePath("/admin/cashea");
  return { success: "Pago de Cashea registrado" };
}

/** Atajo: registra un pago por el total pendiente actual, dejando el saldo en $0. */
export async function markAllCasheaPaid(pendingAmount: number) {
  const session = await requireAdmin();
  if (pendingAmount <= 0) return;

  await prisma.casheaSettlement.create({
    data: {
      amountUSD: pendingAmount,
      note: "Marcado como pagado en su totalidad",
      createdByUserId: session.userId,
    },
  });

  revalidatePath("/admin/cashea");
}
