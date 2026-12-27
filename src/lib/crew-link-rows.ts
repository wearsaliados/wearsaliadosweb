import "server-only";
import { prisma } from "@/lib/prisma";
import { cardLinkMessage } from "@/lib/crew";
import { prettyPhone, waLink } from "@/lib/crew-ranks";
import type { LinkRequestRow } from "@/components/crew-link-requests";

/** Solicitudes de enlace aún sin enviar (de las últimas 2 semanas). */
export async function pendingLinkRows(): Promise<LinkRequestRow[]> {
  const reqs = await prisma.crewLinkRequest.findMany({
    where: { sentAt: null, createdAt: { gte: new Date(Date.now() - 14 * 24 * 3600 * 1000) } },
    include: { member: { select: { id: true, firstName: true, lastName: true, phone: true } } },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  return reqs.map((r) => ({
    id: r.id,
    name: `${r.member.firstName} ${r.member.lastName}`,
    phone: prettyPhone(r.member.phone),
    url: waLink(r.member.phone, cardLinkMessage(r.member.firstName, r.member.id)),
    at: r.createdAt.toLocaleString("es-VE", { timeZone: "America/Caracas", dateStyle: "short", timeStyle: "short" }),
  }));
}
