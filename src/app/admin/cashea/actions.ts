"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export type FormState = { error?: string; success?: string };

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
  const parsed = settlementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  await prisma.casheaSettlement.create({
    data: {
      amountUSD: parsed.data.amountUSD,
      note: parsed.data.note?.trim() || null,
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
