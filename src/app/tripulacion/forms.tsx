"use client";

import { useActionState, type ReactNode } from "react";
import { openCardByPhone, registerOnline, type PublicFormState } from "./actions";

const initial: PublicFormState = {};
const input = "min-h-[48px] w-full min-w-0 rounded-xl border border-wears-tan/40 bg-white px-3 text-base";
const label = "mb-1 block text-sm font-medium text-wears-espresso/80";

export function RegisterForm({ refPhone, origen }: { refPhone?: string; origen?: string }) {
  const [state, action, pending] = useActionState(registerOnline, initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="origen" value={origen ?? ""} />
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
  const [state, action, pending] = useActionState(openCardByPhone, initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <label className={label} htmlFor="open-phone">Tu WhatsApp</label>
        <input id="open-phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="0414 123 4567" className={input} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-[52px] rounded-xl bg-wears-black px-5 text-base font-bold text-wears-cream disabled:opacity-60"
      >
        {pending ? "Abriendo..." : "Ver mi tarjeta y mis premios"}
      </button>
      {state.error && <p className="text-sm font-medium text-red-600">{state.error}</p>}
    </form>
  );
}

/** Botón del encabezado: baja a "Ya soy tripulante" y deja el cursor en el WhatsApp. */
export function SeePrizesButton({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <a
      href="#ya-soy-tripulante"
      className={className}
      onClick={(e) => {
        const input = document.getElementById("open-phone") as HTMLInputElement | null;
        if (!input) return;
        e.preventDefault();
        // El foco va primero (dentro del toque) para que el teléfono abra el teclado.
        input.focus({ preventScroll: true });
        document.getElementById("ya-soy-tripulante")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }}
    >
      {children}
    </a>
  );
}
