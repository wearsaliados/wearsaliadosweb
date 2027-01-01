"use client";

import { useActionState } from "react";
import { reassignSaleSeller, type FormState } from "../actions";

const initialState: FormState = {};

export default function ReassignSaleForm({
  saleId,
  currentSellerId,
  sellers,
}: {
  saleId: string;
  currentSellerId: string;
  sellers: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(
    reassignSaleSeller.bind(null, saleId, currentSellerId),
    initialState
  );

  return (
    <form action={formAction} className="flex items-center gap-1.5">
      <select
        name="sellerId"
        defaultValue={currentSellerId}
        className="rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
      >
        <option value="">Quitar comisión</option>
        {sellers.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full border border-wears-tan/40 px-2.5 py-1 text-xs font-medium text-wears-black hover:border-wears-gold disabled:opacity-60"
      >
        {pending ? "..." : "Corregir"}
      </button>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
