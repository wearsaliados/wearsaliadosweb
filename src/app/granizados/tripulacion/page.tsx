import { requireAdminOrCashier } from "@/lib/auth";
import { crewCounts, crewPublicUrl } from "@/lib/crew";
import CrewBox from "@/components/crew-box";
import CrewLinkRequests from "@/components/crew-link-requests";
import { pendingLinkRows } from "@/lib/crew-link-rows";

export default async function CajaTripulacionPage() {
  await requireAdminOrCashier();
  const [counts, linkRows] = await Promise.all([crewCounts(), pendingLinkRows()]);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <div>
        <h1 className="text-2xl font-extrabold">Tripulación Wears</h1>
        <p className="mt-1 text-sm text-wears-espresso/70">
          Inscribe a un cliente sin compra o entrega sus premios (granizado Grumete, llavero, regalo de
          cumpleaños…). Las millas de una compra se suman al final de cada venta.
        </p>
        <p className="mt-2 text-sm">
          <b>{counts.total}</b> tripulantes a bordo
          {counts.giftLeft > 0 && <> · quedan <b>{counts.giftLeft}</b> cupos de la campaña Primeros 100</>}
        </p>
      </div>
      <CrewLinkRequests rows={linkRows} />
      <CrewBox />
      <a
        href={crewPublicUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-wears-espresso/70 underline"
      >
        Ver la página de la Tripulación que ven los clientes
      </a>
    </div>
  );
}
