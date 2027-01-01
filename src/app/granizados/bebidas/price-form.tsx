"use client";

import { useActionState } from "react";
import { updateGranizadoDrinkPrice, type DrinkFormState } from "../actions";

const initialState: DrinkFormState = {};

export default function PriceForm({ drinkId, price }: { drinkId: string; price: number }) {
  const [state, formAction, pending] = useActionState(
    updateGranizadoDrinkPrice.bind(null, drinkId),
    initialState
  );

  return (
    <form action={formAction} className="flex items-center gap-1.5">
      <span className="text-xs text-wears-espresso/60">$</span>
      <input
        name="price"
        type="number"
        step="0.01"
        min={0.01}
        defaultValue={price}
        className="w-20 rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-wears-tan/40 px-3 py-1 text-xs font-medium text-wears-black hover:border-wears-gold disabled:opacity-60"
      >
        {pending ? "..." : "Guardar"}
      </button>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
