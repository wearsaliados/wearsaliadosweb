"use client";

import { useActionState } from "react";
import { setManualRateAction, clearManualRateAction, type RateFormState } from "./actions";

const initialState: RateFormState = {};

export default function RateForm({ manualRate }: { manualRate: number | null }) {
  const [state, formAction, pending] = useActionState(setManualRateAction, initialState);

  return (
    <div className="flex flex-col gap-3">
      <form action={formAction} className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm text-wears-espresso/70">
          Tasa manual (Bs. por $1)
          <input
            name="rate"
            type="number"
            min="0"
            step="0.01"
            defaultValue={manualRate ?? ""}
            placeholder="Ej. 170.00"
            required
            className="w-32 rounded-lg border border-wears-tan/30 px-3 py-1.5 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="rounded-full bg-wears-gold px-4 py-1.5 text-sm font-medium text-wears-black hover:bg-wears-tan disabled:opacity-60"
        >
          {pending ? "Guardando..." : "Colocar tasa manual"}
        </button>
        {manualRate !== null && (
          <button
            type="button"
            onClick={() => clearManualRateAction()}
            className="rounded-full border border-wears-tan/40 px-4 py-1.5 text-sm text-wears-black hover:border-red-300 hover:text-red-600"
          >
            Quitar (volver a tasa BCV automática)
          </button>
        )}
      </form>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-emerald-600">{state.success}</p>}
    </div>
  );
}
