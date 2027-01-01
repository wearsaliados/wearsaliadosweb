"use server";

import { revalidatePath } from "next/cache";
import { requireAdminOrCashier } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  awardSale,
  createMember,
  deliverReward,
  loadMember,
  memberView,
  rankUpMessage,
  referrerMessage,
  summaryMessage,
  welcomeMessage,
  type MemberView,
} from "@/lib/crew";
import { REFERRAL_MILES, isValidPhone, normalizePhone, waLink } from "@/lib/crew-ranks";

export type CrewFindResult = { error?: string; phone?: string; member?: MemberView | null };

/** La caja busca al cliente por su WhatsApp. */
export async function crewFind(rawPhone: string): Promise<CrewFindResult> {
  await requireAdminOrCashier();
  const phone = normalizePhone(rawPhone);
  if (!isValidPhone(phone)) return { error: "Revisa el número de WhatsApp." };
  const m = await loadMember({ phone });
  return { phone, member: m ? memberView(m) : null };
}

export type CrewAwardInput = {
  phone: string;
  firstName?: string;
  lastName?: string;
  refPhone?: string;
  /** "C:<groupId>" (caja de calzado) o "G:<id>" (granizados). Vacío = solo inscribir. */
  saleRef?: string | null;
};

export type CrewMessage = { label: string; url: string };

export type CrewAwardResult = {
  error?: string;
  member?: MemberView;
  miles?: number;
  created?: boolean;
  gift?: boolean;
  rankUp?: boolean;
  referrerName?: string | null;
  messages?: CrewMessage[];
};

/**
 * Inscribe al cliente si es nuevo y suma las millas de la venta. Devuelve
 * los mensajes de WhatsApp listos para que el cajero los envíe.
 */
export async function crewAward(input: CrewAwardInput): Promise<CrewAwardResult> {
  const session = await requireAdminOrCashier();
  const phone = normalizePhone(input.phone);
  if (!isValidPhone(phone)) return { error: "Revisa el número de WhatsApp." };

  try {
    let created = false;
    let gift = false;
    let existing = await loadMember({ phone });
    if (!existing) {
      const res = await createMember({
        phone,
        firstName: input.firstName ?? "",
        lastName: input.lastName ?? "",
        refPhone: input.refPhone,
        createdByUserId: session.userId,
        source: "caja",
      });
      created = res.created;
      gift = res.gift;
      existing = await loadMember({ id: res.member.id });
    }
    if (!existing) return { error: "No se pudo inscribir al cliente." };

    let miles = 0;
    let rankUp = false;
    let referrer: { id: string; firstName: string; phone: string } | null = null;
    if (input.saleRef) {
      const r = await awardSale(existing.id, input.saleRef, session.userId);
      miles = r.miles;
      rankUp = r.rankUp;
      referrer = r.referrer;
    }

    const fresh = await loadMember({ id: existing.id });
    const view = memberView(fresh!);
    const messages: CrewMessage[] = [];
    if (created) {
      messages.push({
        label: "Enviar bienvenida por WhatsApp",
        url: waLink(view.phone, welcomeMessage(view, { gift, referrerName: referrer?.firstName })),
      });
    } else if (rankUp) {
      messages.push({ label: "Avisar el nuevo rango por WhatsApp", url: waLink(view.phone, rankUpMessage(view)) });
    } else if (miles > 0) {
      messages.push({ label: "Enviar resumen por WhatsApp", url: waLink(view.phone, summaryMessage(view, miles)) });
    }
    if (referrer) {
      const r = await loadMember({ id: referrer.id });
      if (r) {
        messages.push({
          label: `Avisar a ${referrer.firstName} que ganó ${REFERRAL_MILES} millas`,
          url: waLink(r.phone, referrerMessage(memberView(r), view.firstName)),
        });
      }
    }

    revalidatePath("/admin/tripulacion");
    return { member: view, miles, created, gift, rankUp, referrerName: referrer?.firstName ?? null, messages };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo sumar las millas." };
  }
}

/** Marca como entregado un premio de una sola vez. */
export async function crewDeliver(memberId: string, rewardId: string): Promise<CrewFindResult> {
  const session = await requireAdminOrCashier();
  try {
    await deliverReward(memberId, rewardId, session.userId);
    const m = await loadMember({ id: memberId });
    revalidatePath("/admin/tripulacion");
    return { member: m ? memberView(m) : null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo marcar el premio." };
  }
}

/** La caja marca como enviado el enlace que pidió un cliente. */
export async function crewMarkLinkSent(requestId: string) {
  await requireAdminOrCashier();
  await prisma.crewLinkRequest.update({ where: { id: requestId }, data: { sentAt: new Date() } });
  revalidatePath("/granizados/tripulacion");
  revalidatePath("/admin/tripulacion");
}
