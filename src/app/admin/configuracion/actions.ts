"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { notifyAdmin } from "@/lib/notifications";
import { setManualRate } from "@/lib/exchange-rate";

export type RateFormState = { error?: string; success?: string };

export async function sendTestNotification() {
  await requireAdmin();
  await notifyAdmin({
    event: "test_notification",
    subject: "Notificación de prueba — Wears Inventario",
    message: "Si ves este mensaje, las notificaciones están funcionando correctamente.",
  });
  revalidatePath("/admin/configuracion");
}

const rateSchema = z.object({
  rate: z.coerce.number().positive("La tasa debe ser mayor a 0"),
});

/** Coloca la tasa manual (bolívares por dólar) que usarán las cajas. */
export async function setManualRateAction(
  _prev: RateFormState,
  formData: FormData
): Promise<RateFormState> {
  await requireAdmin();
  const parsed = rateSchema.safeParse({ rate: formData.get("rate") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Tasa inválida" };
  }
  await setManualRate(parsed.data.rate);
  revalidatePath("/admin/configuracion");
  return { success: `Tasa manual colocada: ${parsed.data.rate} Bs./$.` };
}

/** Quita la tasa manual para que las cajas vuelvan a usar la tasa BCV automática. */
export async function clearManualRateAction(): Promise<void> {
  await requireAdmin();
  await setManualRate(null);
  revalidatePath("/admin/configuracion");
}
