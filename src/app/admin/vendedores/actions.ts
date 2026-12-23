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

/** Marca como pagado todo lo pendiente de un vendedor: reinicia su saldo en $0 y cuenta desde ahora. */
export async function markSellerFullyPaid(sellerId: string) {
  await requireAdmin();
  await prisma.seller.update({
    where: { id: sellerId },
    data: { openingBalance: 0, pendingSince: new Date() },
  });

  revalidatePath(`/admin/vendedores/${sellerId}`);
  revalidatePath("/admin/vendedores");
  revalidatePath("/cajero/caja");
  revalidatePath("/cajero");
}

const reassignSchema = z.object({
  sellerId: z.string(),
});

/** Corrige a qué vendedor quedó marcada una venta (ej. el cajero eligió el nombre equivocado). */
export async function reassignSaleSeller(
  saleId: string,
  previousSellerId: string,
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  await requireAdmin();
  const parsed = reassignSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const newSellerId = parsed.data.sellerId || null;

  const sale = await prisma.sale.findUnique({ where: { id: saleId } });
  if (!sale) return { error: "Venta no encontrada" };

  if (newSellerId) {
    const seller = await prisma.seller.findUnique({ where: { id: newSellerId } });
    if (!seller) return { error: "Vendedor no encontrado" };
  }

  await prisma.sale.update({
    where: { id: saleId },
    data: newSellerId
      ? { sellerId: newSellerId, sellerCommission: sale.quantity * 1 } // $1 por unidad
      : { sellerId: null, sellerCommission: 0 },
  });

  revalidatePath(`/admin/vendedores/${previousSellerId}`);
  if (newSellerId) revalidatePath(`/admin/vendedores/${newSellerId}`);
  revalidatePath("/admin/vendedores");
  revalidatePath("/cajero/caja");
  revalidatePath("/cajero");
  return { success: "Vendedor de la venta corregido" };
}
