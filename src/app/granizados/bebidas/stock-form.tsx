"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { registerGranizadoDrinkMovement, type DrinkFormState } from "../actions";

const initialState: DrinkFormState = {};

export default function StockForm({ drinkId }: { drinkId: string }) {
  const [state, formAction, pending] = useActionState(
    registerGranizadoDrinkMovement.bind(null, drinkId),
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<"RECEIVE" | "ADJUSTMENT">("RECEIVE");

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap items-center gap-1.5">
      <select
        name="type"
        value={type}
        onChange={(e) => setType(e.target.value as "RECEIVE" | "ADJUSTMENT")}
        className="rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
      >
        <option value="RECEIVE">Entrada</option>
        <option value="ADJUSTMENT">Ajuste (+/-)</option>
      </select>
      <input
        name="quantityDelta"
        type="number"
        min={type === "RECEIVE" ? 1 : undefined}
        placeholder={type === "RECEIVE" ? "Cantidad" : "+/- cantidad"}
        required
        className="w-24 rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
      />
      <input
        name="note"
        placeholder="Nota (opcional)"
        className="w-32 rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-wears-tan/40 px-3 py-1 text-xs font-medium text-wears-black hover:border-wears-gold disabled:opacity-60"
      >
        {pending ? "Guardando..." : "Guardar"}
      </button>
      {state.error && <p className="w-full text-xs text-red-600">{state.error}</p>}
      {state.success && <p className="w-full text-xs text-emerald-600">{state.success}</p>}
    </form>
  );
}
