"use client";

import { useActionState, useEffect, useRef } from "react";
import { registerCasheaSettlement, type FormState } from "./actions";

const initialState: FormState = {};

export default function SettlementForm() {
  const [state, formAction, pending] = useActionState(registerCasheaSettlement, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1">
        <span className="text-sm text-wears-espresso/60">$</span>
        <input
          name="amountUSD"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Monto"
          required
          className="w-28 rounded-lg border border-wears-tan/30 px-3 py-1.5 text-sm"
        />
      </div>
      <input
        name="note"
        type="text"
        placeholder="Nota (opcional)"
        className="flex-1 min-w-[10rem] rounded-lg border border-wears-tan/30 px-3 py-1.5 text-sm"
      />
      <label className="flex items-center gap-1 text-xs text-wears-espresso/60">
        Comprobante (opcional)
        <input
          name="receipt"
          type="file"
          accept="image/*,application/pdf"
          className="w-48 rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-wears-gold px-4 py-1.5 text-sm font-medium text-wears-black hover:bg-wears-tan disabled:opacity-60"
      >
        {pending ? "Guardando..." : "Registrar pago de Cashea"}
      </button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="text-sm text-emerald-600">{state.success}</p>}
    </form>
  );
}
