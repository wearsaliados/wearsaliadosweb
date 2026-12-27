"use client";

import { useActionState } from "react";
import { openCard, registerOnline, type PublicFormState } from "./actions";

const initial: PublicFormState = {};
const input = "min-h-[48px] w-full min-w-0 rounded-xl border border-wears-tan/40 bg-white px-3 text-base";
const label = "mb-1 block text-sm font-medium text-wears-espresso/80";

export function RegisterForm({ refPhone }: { refPhone?: string }) {
  const [state, action, pending] = useActionState(registerOnline, initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label} htmlFor="reg-first">Nombre</label>
          <input id="reg-first" name="firstName" required autoComplete="given-name" className={input} />
        </div>
        <div>
          <label className={label} htmlFor="reg-last">Apellido</label>
          <input id="reg-last" name="lastName" required autoComplete="family-name" className={input} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="reg-phone">WhatsApp</label>
        <input id="reg-phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="0414 123 4567" className={input} />
      </div>
      <div>
        <label className={label} htmlFor="reg-ref">¿Quién te invitó? WhatsApp (opcional)</label>
        <input
          id="reg-ref"
          name="refPhone"
          inputMode="tel"
          defaultValue={refPhone ?? ""}
          placeholder="Con tu primera compra, ambos ganan 20 millas"
          className={input}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-[52px] rounded-xl bg-wears-gold px-5 text-base font-bold text-wears-black disabled:opacity-60"
      >
        {pending ? "Registrando..." : "Unirme a la tripulación"}
      </button>
      {state.error && <p className="text-sm font-medium text-red-600">{state.error}</p>}
    </form>
  );
}

export function OpenCardForm() {
  const [state, action, pending] = useActionState(openCard, initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <label className={label} htmlFor="open-phone">WhatsApp</label>
        <input id="open-phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="0414 123 4567" className={input} />
      </div>
      <div>
        <label className={label} htmlFor="open-number">Número de tripulante</label>
        <input id="open-number" name="number" required inputMode="numeric" placeholder="Ej. 027" className={input} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-[52px] rounded-xl bg-wears-black px-5 text-base font-bold text-wears-cream disabled:opacity-60"
      >
        {pending ? "Abriendo..." : "Ver mi tarjeta"}
      </button>
      {state.error && <p className="text-sm font-medium text-red-600">{state.error}</p>}
      <p className="text-xs text-wears-espresso/60">Tu número de tripulante viene en el mensaje de bienvenida por WhatsApp.</p>
    </form>
  );
}
