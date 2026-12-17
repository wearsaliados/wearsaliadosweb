"use client";

import { useActionState } from "react";
import { deleteGranizadoExpense, type FormState } from "./actions";

const initialState: FormState = {};

export default function DeleteExpenseButton({ expenseId }: { expenseId: string }) {
  const [state, formAction, pending] = useActionState(
    deleteGranizadoExpense.bind(null, expenseId),
    initialState
  );

  return (
    <form action={formAction} className="inline">
      <button
        type="submit"
        disabled={pending}
        className="text-xs font-semibold text-red-600 underline disabled:opacity-50"
      >
        {pending ? "Eliminando..." : "Eliminar"}
      </button>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
