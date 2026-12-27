"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { createMember, memberIdFromToken, memberToken } from "@/lib/crew";
import { isValidPhone, normalizePhone } from "@/lib/crew-ranks";

export type PublicFormState = { error?: string; success?: string };

/** Registro desde la página (sin compra): número de tripulante + regalo Primeros 100. */
export async function registerOnline(_prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!isValidPhone(phone)) return { error: "Revisa tu número de WhatsApp." };
  const existing = await prisma.crewMember.findUnique({ where: { phone } });
  if (existing) {
    return { error: "Ese WhatsApp ya es tripulante. Abre tu tarjeta con tu número de tripulante." };
  }
  let token = "";
  try {
    const res = await createMember({
      phone,
      firstName: String(formData.get("firstName") ?? ""),
      lastName: String(formData.get("lastName") ?? ""),
      refPhone: String(formData.get("refPhone") ?? ""),
    });
    token = memberToken(res.member.id);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo completar el registro." };
  }
  revalidatePath("/tripulacion");
  redirect(`/tripulacion/mi?c=${token}&nuevo=1`);
}

/** Abre la tarjeta con WhatsApp + número de tripulante (lo trae el mensaje de bienvenida). */
export async function openCard(_prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  const number = Number(String(formData.get("number") ?? "").replace(/\D/g, ""));
  if (!isValidPhone(phone) || !number) return { error: "Escribe tu WhatsApp y tu número de tripulante." };
  const m = await prisma.crewMember.findUnique({ where: { phone } });
  if (!m || m.number !== number) {
    return { error: "No coinciden. Revisa el número de tripulante que te llegó por WhatsApp." };
  }
  redirect(`/tripulacion/mi?c=${memberToken(m.id)}`);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Perfil después de la bienvenida: cumpleaños (para su regalo) y correo (promociones). */
export async function saveProfile(token: string, _prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const id = memberIdFromToken(token);
  if (!id) return { error: "Enlace no válido." };
  const data: { birthday?: string; email?: string; emailOptIn?: boolean } = {};

  if (formData.has("day") || formData.has("month")) {
    const day = Number(formData.get("day"));
    const month = Number(formData.get("month"));
    if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return { error: "Elige el día y el mes de tu cumpleaños." };
    data.birthday = `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  if (formData.has("email")) {
    const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 120);
    if (!EMAIL_RE.test(email)) return { error: "Revisa tu correo electrónico." };
    data.email = email;
    data.emailOptIn = formData.get("optIn") === "on";
  }
  if (!Object.keys(data).length) return { error: "Completa los datos." };

  await prisma.crewMember.update({ where: { id }, data });
  revalidatePath("/tripulacion/mi");
  revalidatePath("/admin/tripulacion");
  return { success: "¡Listo! Datos guardados." };
}

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export async function submitReview(token: string, _prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const id = memberIdFromToken(token);
  if (!id) return { error: "Enlace no válido." };
  const stars = Math.round(Number(formData.get("stars")));
  const text = String(formData.get("text") ?? "").trim().slice(0, 400);
  if (!(stars >= 1 && stars <= 5)) return { error: "Elige de 1 a 5 estrellas." };
  if (text.length < 3) return { error: "Escribe tu reseña." };

  let photoUrl: string | null = null;
  const file = formData.get("photo");
  if (file instanceof File && file.size > 0) {
    if (!file.type.startsWith("image/")) return { error: "La foto debe ser una imagen." };
    if (file.size > MAX_PHOTO_BYTES) return { error: "La foto es muy pesada (máximo 4 MB)." };
    try {
      const blob = await put(`tripulacion/resenas/${id}-${Date.now()}`, file, {
        access: "public",
        addRandomSuffix: true,
      });
      photoUrl = blob.url;
    } catch {
      return { error: "No se pudo subir la foto. Intenta sin foto o más tarde." };
    }
  }

  await prisma.crewReview.upsert({
    where: { memberId: id },
    create: { memberId: id, stars, text, photoUrl, status: "PENDIENTE" },
    update: { stars, text, ...(photoUrl ? { photoUrl } : {}), status: "PENDIENTE" },
  });
  revalidatePath("/admin/tripulacion");
  return { success: "¡Gracias! Publicaremos tu reseña cuando la revisemos." };
}
