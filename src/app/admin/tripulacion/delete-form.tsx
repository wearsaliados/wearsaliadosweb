"use client";

import { useActionState } from "react";
import { deleteMember, type AdminFormState } from "./actions";

const initial: AdminFormState = {};

export default function DeleteMemberForm({ memberId }: { memberId: string }) {
  const [state, action, pending] = useActionState(deleteMember.bind(null, memberId), initial);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div>
        <label className="mb-1 block text-xs text-wears-espresso/70" htmlFor="del-confirm">
          Escribe ELIMINAR para confirmar
        </label>
        <input id="del-confirm" name="confirm" autoComplete="off" className="w-40 rounded-lg border border-red-300 px-3 py-2 text-sm" />
      </div>
      <button type="submit" disabled={pending} className="rounded-full bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
        {pending ? "Eliminando..." : "Eliminar tripulante"}
      </button>
      {state.error && <p className="w-full text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
