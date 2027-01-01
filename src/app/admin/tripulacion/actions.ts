"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { deliverReward } from "@/lib/crew";
import { REWARD_BY_ID, crewNumber, crewStatus, isValidPhone, normalizePhone } from "@/lib/crew-ranks";

function refresh(memberId?: string) {
  revalidatePath("/admin/tripulacion");
  if (memberId) revalidatePath(`/admin/tripulacion/${memberId}`);
  revalidatePath("/tripulacion");
}

export async function setReviewStatus(reviewId: string, status: "APROBADA" | "DESCARTADA") {
  await requireAdmin();
  await prisma.crewReview.update({ where: { id: reviewId }, data: { status } });
  refresh();
}

export type AdminFormState = { error?: string; success?: string };

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export async function uploadRewardPhoto(rewardId: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin();
  if (!REWARD_BY_ID[rewardId]) return { error: "Premio desconocido" };
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Elige una foto" };
  if (!file.type.startsWith("image/")) return { error: "Debe ser una imagen" };
  if (file.size > MAX_PHOTO_BYTES) return { error: "Máximo 4 MB" };
  try {
    const blob = await put(`tripulacion/premios/${rewardId}`, file, { access: "public", addRandomSuffix: true });
    await prisma.crewRewardPhoto.upsert({
      where: { rewardId },
      create: { rewardId, url: blob.url },
      update: { url: blob.url },
    });
  } catch (err) {
    return { error: err instanceof Error ? `No se pudo subir: ${err.message}` : "No se pudo subir" };
  }
  refresh();
  return { success: "Foto guardada" };
}

export async function removeRewardPhoto(rewardId: string) {
  await requireAdmin();
  await prisma.crewRewardPhoto.deleteMany({ where: { rewardId } });
  refresh();
}

/** Suma o resta millas a mano (por ejemplo, una venta anulada en la caja de calzado). */
export async function adjustMiles(memberId: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const session = await requireAdmin();
  const miles = Math.trunc(Number(formData.get("miles")));
  const note = String(formData.get("note") ?? "").trim().slice(0, 120);
  if (!miles) return { error: "Escribe las millas (usa - para restar)" };
  if (!note) return { error: "Escribe el motivo" };
  await prisma.$transaction(async (tx) => {
    await tx.crewMilesEntry.create({
      data: { memberId, miles, kind: "AJUSTE", note, createdByUserId: session.userId },
    });
    const m = await tx.crewMember.findUniqueOrThrow({ where: { id: memberId }, include: { entries: true } });
    // Un ajuste negativo también puede bajar el rango: se recalcula desde cero
    // con las millas de los últimos 12 meses.
    const st = miles < 0 ? crewStatus({ level: 0, levelUntil: new Date(Date.now() + 1000) }, m.entries) : crewStatus(m, m.entries);
    await tx.crewMember.update({
      where: { id: memberId },
      data: miles < 0 ? { level: st.level, levelUntil: m.levelUntil } : { level: st.level, levelUntil: st.until },
    });
  });
  refresh(memberId);
  return { success: `${miles > 0 ? "+" : ""}${miles} millas registradas` };
}

export async function adminDeliverReward(memberId: string, rewardId: string) {
  const session = await requireAdmin();
  try {
    await deliverReward(memberId, rewardId, session.userId);
  } catch {
    // Ya estaba entregado (doble toque): no hay nada que hacer.
  }
  refresh(memberId);
}

/** Elimina a un tripulante (por ejemplo, registros de prueba) con todo su historial. */
export async function deleteMember(memberId: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin();
  if (formData.get("confirm") !== "ELIMINAR") return { error: "Escribe ELIMINAR para confirmar." };
  await prisma.crewMember.delete({ where: { id: memberId } });
  refresh();
  redirect("/admin/tripulacion");
}

/** Deja los números de tripulante seguidos (001, 002…) respetando el orden actual. */
export async function renumberMembers() {
  await requireAdmin();
  // Dos pasos en la base de datos: primero se apartan a un rango alto (el número es único)
  // y luego se numeran 1, 2, 3… en el orden actual.
  await prisma.$transaction([
    prisma.$executeRaw`UPDATE "CrewMember" SET "number" = "number" + 1000000`,
    prisma.$executeRaw`UPDATE "CrewMember" AS c SET "number" = r.rn FROM (SELECT "id", ROW_NUMBER() OVER (ORDER BY "number", "createdAt") AS rn FROM "CrewMember") AS r WHERE c."id" = r."id"`,
  ]);
  refresh();
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Corrige los datos de un tripulante (nombre, WhatsApp, correo, cumpleaños). */
export async function updateMember(memberId: string, _prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const firstName = String(formData.get("firstName") ?? "").trim().slice(0, 60);
  const lastName = String(formData.get("lastName") ?? "").trim().slice(0, 60);
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  const emailRaw = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 120);
  const day = Number(formData.get("day") || 0);
  const month = Number(formData.get("month") || 0);
  if (!firstName || !lastName) return { error: "Escribe nombre y apellido." };
  if (!isValidPhone(phone)) return { error: "El WhatsApp no es válido. Ejemplo: 0414 123 4567." };
  if (emailRaw && !EMAIL_RE.test(emailRaw)) return { error: "Revisa el correo." };
  if ((day || month) && !(day >= 1 && day <= 31 && month >= 1 && month <= 12)) return { error: "Elige día y mes del cumpleaños." };
  const other = await prisma.crewMember.findUnique({ where: { phone }, select: { id: true, number: true } });
  if (other && other.id !== memberId) return { error: `Ese WhatsApp ya es del tripulante ${crewNumber(other.number)}.` };
  await prisma.crewMember.update({
    where: { id: memberId },
    data: {
      firstName,
      lastName,
      phone,
      email: emailRaw || null,
      emailOptIn: emailRaw ? formData.get("optIn") === "on" : false,
      birthday: day && month ? `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}` : null,
    },
  });
  refresh(memberId);
  return { success: "Datos guardados." };
}
