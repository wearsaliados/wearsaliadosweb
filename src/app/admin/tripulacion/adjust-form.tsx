"use client";

import { useActionState } from "react";
import { adjustMiles, type AdminFormState } from "./actions";

const initial: AdminFormState = {};

export default function AdjustForm({ memberId }: { memberId: string }) {
  const [state, action, pending] = useActionState(adjustMiles.bind(null, memberId), initial);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div className="w-28">
        <label className="mb-1 block text-xs text-wears-espresso/70" htmlFor="adj-miles">Millas (+/-)</label>
        <input id="adj-miles" name="miles" type="number" step="1" required className="w-full rounded-lg border border-wears-tan/40 px-3 py-2 text-sm" />
      </div>
      <div className="min-w-48 flex-1">
        <label className="mb-1 block text-xs text-wears-espresso/70" htmlFor="adj-note">Motivo</label>
        <input id="adj-note" name="note" required placeholder="Ej. venta anulada" className="w-full rounded-lg border border-wears-tan/40 px-3 py-2 text-sm" />
      </div>
      <button type="submit" disabled={pending} className="rounded-full bg-wears-gold px-4 py-2 text-sm font-medium text-wears-black disabled:opacity-50">
        {pending ? "Guardando..." : "Registrar ajuste"}
      </button>
      {state.error && <p className="w-full text-xs text-red-600">{state.error}</p>}
      {state.success && <p className="w-full text-xs text-emerald-700">{state.success}</p>}
    </form>
  );
}
