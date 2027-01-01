"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { createMember, memberAccess, memberIdFromToken, memberToken, memberViewToken, sendCardLinkByApi, wearsWhatsApp } from "@/lib/crew";
import { isValidPhone, normalizePhone, waLink } from "@/lib/crew-ranks";
import { notifyAdmin } from "@/lib/notifications";

export type PublicFormState = { error?: string; success?: string; contactUrl?: string };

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
      source: String(formData.get("origen") ?? "") || "web",
    });
    token = memberToken(res.member.id);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo completar el registro." };
  }
  revalidatePath("/tripulacion");
  redirect(`/tripulacion/mi?c=${token}&nuevo=1`);
}

/** "Ya soy tripulante": con solo su WhatsApp abre su tarjeta (en modo consulta). */
export async function openCardByPhone(_prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!isValidPhone(phone)) return { error: "Revisa tu número de WhatsApp. Ejemplo: 0414 123 4567." };
  const m = await prisma.crewMember.findUnique({ where: { phone }, select: { id: true } });
  if (!m) return { error: "Ese WhatsApp todavía no es tripulante. Regístrate arriba: es gratis." };
  redirect(`/tripulacion/mi?c=${memberViewToken(m.id)}`);
}

/**
 * "Ya soy tripulante": el cliente solo escribe su WhatsApp y el enlace de su
 * tarjeta le llega a ese mismo WhatsApp (así nadie más puede verla).
 */
export async function requestCardLink(_prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!isValidPhone(phone)) return { error: "Revisa tu número de WhatsApp." };
  const m = await prisma.crewMember.findUnique({ where: { phone } });
  if (!m) return { error: "Ese WhatsApp todavía no es tripulante. Regístrate arriba: es gratis." };

  const contactUrl = waLink(
    wearsWhatsApp(),
    `Hola, soy ${m.firstName} ${m.lastName}. Quiero el enlace de mi tarjeta de la Tripulación Wears.`
  );

  // Si ya lo pidió hace poco, no se repite el envío.
  const recent = await prisma.crewLinkRequest.findFirst({
    where: { memberId: m.id, createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) } },
  });
  if (recent) {
    return {
      success: recent.sentAuto
        ? "Ya te enviamos el enlace a tu WhatsApp. Revisa tus mensajes."
        : "Ya recibimos tu solicitud: te enviaremos el enlace a tu WhatsApp en breve.",
      contactUrl: recent.sentAuto ? undefined : contactUrl,
    };
  }

  const auto = await sendCardLinkByApi(m.phone, m.firstName, m.id);
  await prisma.crewLinkRequest.create({
    data: { memberId: m.id, sentAuto: auto, sentAt: auto ? new Date() : null },
  });
  revalidatePath("/granizados/tripulacion");
  revalidatePath("/admin/tripulacion");
  if (auto) return { success: "¡Listo! Te enviamos el enlace de tu tarjeta a tu WhatsApp." };

  await notifyAdmin({
    event: "crew_link_request",
    subject: "Tripulación Wears: un cliente pide su enlace",
    message: `${m.firstName} ${m.lastName} (${m.phone}) pidió el enlace de su tarjeta. Envíaselo desde la pestaña Tripulación de la caja.`,
  }).catch(() => {});
  return {
    success: "¡Listo! Te enviaremos el enlace de tu tarjeta a tu WhatsApp en breve.",
    contactUrl,
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Perfil después de la bienvenida: cumpleaños (para su regalo) y correo (promociones). */
export async function saveProfile(token: string, _prev: PublicFormState, formData: FormData): Promise<PublicFormState> {
  const access = memberAccess(token);
  if (!access) return { error: "Enlace no válido." };
  const id = access.id;
  // Con el enlace de consulta solo se completan datos vacíos, nunca se reemplazan.
  const current = await prisma.crewMember.findUnique({ where: { id }, select: { birthday: true, email: true } });
  if (!current) return { error: "Enlace no válido." };
  if (!access.full) {
    if (current.birthday) {
      formData.delete("day");
      formData.delete("month");
    }
    if (current.email) formData.delete("email");
  }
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
  const access = memberAccess(token);
  if (!access) return { error: "Enlace no válido." };
  const id = access.id;
  if (!access.full && (await prisma.crewReview.findUnique({ where: { memberId: id }, select: { id: true } }))) {
    return { error: "Ya tienes una reseña. Para cambiarla, abre tu tarjeta desde el enlace que te llegó por WhatsApp." };
  }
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
