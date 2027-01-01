import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CREW_RANKS, YEAR_MS, birthdayLabel, crewNumber, crewStatus } from "@/lib/crew-ranks";

/** Descarga la base de datos de tripulantes en CSV (se abre en Excel, Numbers o Google Sheets). */
export async function GET() {
  await requireAdmin();
  const now = new Date();
  const members = await prisma.crewMember.findMany({
    include: { entries: { where: { createdAt: { gte: new Date(now.getTime() - 3 * YEAR_MS) } } } },
    orderBy: { number: "asc" },
  });

  const esc = (v: unknown) => {
    const s = String(v ?? "");
    // Evita que una hoja de cálculo interprete el texto como fórmula.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const header = ["Número", "Nombre", "Apellido", "WhatsApp", "Correo", "Acepta promociones", "Cumpleaños", "Rango", "Millas 12 meses", "Origen", "Inscrito"];
  const rows = members.map((m) => {
    const st = crewStatus(m, m.entries, now);
    return [
      crewNumber(m.number),
      m.firstName,
      m.lastName,
      `+${m.phone}`,
      m.email ?? "",
      m.email ? (m.emailOptIn ? "Sí" : "No") : "",
      birthdayLabel(m.birthday) ?? "",
      CREW_RANKS[st.level].name,
      st.yearMiles,
      m.source ?? "",
      m.createdAt.toISOString().slice(0, 10),
    ];
  });
  const csv = "\uFEFF" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tripulacion-wears-${now.toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
