"use client";

import { useActionState, useEffect, useRef } from "react";
import { createGranizadoDrink, type DrinkFormState } from "../actions";

const initialState: DrinkFormState = {};

export default function DrinkForm() {
  const [state, formAction, pending] = useActionState(createGranizadoDrink, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-3">
      <input
        name="name"
        placeholder="Nombre (ej.: Lipton 500ml)"
        required
        className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
      />
      <div className="flex items-center gap-1">
        <span className="text-sm text-wears-espresso/60">$</span>
        <input
          name="price"
          type="number"
          step="0.01"
          min={0.01}
          placeholder="Precio"
          required
          className="w-24 rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
        />
      </div>
      <input
        name="quantity"
        type="number"
        min={0}
        placeholder="Existencia inicial"
        required
        className="w-36 rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
      />
      <input
        name="minStock"
        type="number"
        min={0}
        defaultValue={6}
        placeholder="Mínimo"
        className="w-24 rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
        title="Cantidad mínima antes de avisar que hay poco stock"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-wears-gold px-4 py-1.5 text-sm font-medium text-wears-gold hover:bg-wears-gold hover:text-wears-black disabled:opacity-60"
      >
        {pending ? "Agregando..." : "Agregar bebida"}
      </button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
      {state.success && <p className="w-full text-sm text-emerald-600">{state.success}</p>}
    </form>
  );
}
