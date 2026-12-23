"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export type FormState = { error?: string; success?: string };

const sellerSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio"),
});

/** Agrega una vendedora/vendedor nuevo a la lista (no inicia sesión). */
export async function createSeller(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = sellerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  const existing = await prisma.seller.findUnique({ where: { name: parsed.data.name } });
  if (existing) {
    return { error: "Ya existe un vendedor con ese nombre" };
  }

  await prisma.seller.create({ data: { name: parsed.data.name } });
  revalidatePath("/admin/vendedores");
  return { success: `Vendedor "${parsed.data.name}" agregado.` };
}

export async function toggleSellerActive(sellerId: string, active: boolean) {
  await requireAdmin();
  await prisma.seller.update({ where: { id: sellerId }, data: { active } });
  revalidatePath("/admin/vendedores");
}

const openingBalanceSchema = z.object({
  openingBalance: z.coerce.number().min(0, "El saldo no puede ser negativo"),
});

/** Ajusta a mano el saldo pendiente de un vendedor (ej. para corregir el control de comisiones). */
export async function updateSellerOpeningBalance(
  sellerId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireAdmin();
  const parsed = openingBalanceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  await prisma.seller.update({
    where: { id: sellerId },
    data: { openingBalance: parsed.data.openingBalance },
  });

  revalidatePath(`/admin/vendedores/${sellerId}`);
  revalidatePath("/admin/vendedores");
  revalidatePath("/cajero/caja");
  return { success: "Saldo pendiente actualizado" };
}

const markPaidSchema = z.object({
  month: z.string().min(1),
  amount: z.coerce.number().min(0),
});

/** Marca la comisión de un mes como pagada a un vendedor. */
export async function markSellerCommissionPaid(
  sellerId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireAdmin();
  const parsed = markPaidSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }

  await prisma.sellerCommissionPayment.upsert({
    where: { sellerId_month: { sellerId, month: parsed.data.month } },
    update: { amount: parsed.data.amount, paidAt: new Date() },
    create: { sellerId, month: parsed.data.month, amount: parsed.data.amount },
  });

  revalidatePath(`/admin/vendedores/${sellerId}`);
  return { success: "Comisión marcada como pagada" };
}
