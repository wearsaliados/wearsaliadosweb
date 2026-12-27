"use client";

import { useState } from "react";
import { crewMarkLinkSent } from "@/lib/crew-actions";

export type LinkRequestRow = { id: string; name: string; phone: string; url: string; at: string };

/** Clientes que pidieron el enlace de su tarjeta: se envía con un toque. */
export default function CrewLinkRequests({ rows }: { rows: LinkRequestRow[] }) {
  const [done, setDone] = useState<Set<string>>(new Set());
  const pending = rows.filter((r) => !done.has(r.id));
  if (!pending.length) return null;
  return (
    <div className="rounded-2xl border-2 border-[#1FA855] bg-white p-4">
      <p className="font-bold">Piden el enlace de su tarjeta ({pending.length})</p>
      <p className="mb-3 text-sm text-wears-espresso/70">Toca “Enviar” y luego enviar en WhatsApp.</p>
      <ul className="flex flex-col gap-2">
        {pending.map((r) => (
          <li key={r.id} className="flex items-center gap-3">
            <span className="min-w-0 flex-1 text-sm">
              <b>{r.name}</b>
              <span className="block text-xs text-wears-espresso/60">{r.phone} · {r.at}</span>
            </span>
            <a
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                setDone((s) => new Set(s).add(r.id));
                void crewMarkLinkSent(r.id);
              }}
              className="flex min-h-[44px] items-center rounded-lg bg-[#1FA855] px-4 text-sm font-bold text-white"
            >
              Enviar
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
