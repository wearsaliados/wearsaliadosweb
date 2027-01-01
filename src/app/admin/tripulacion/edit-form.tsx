"use client";

import { useActionState } from "react";
import { updateMember, type AdminFormState } from "./actions";
import { MONTHS } from "@/lib/crew-ranks";

const initial: AdminFormState = {};
const field = "w-full rounded-lg border border-wears-tan/40 px-3 py-2 text-sm";
const label = "mb-1 block text-xs text-wears-espresso/70";

export default function EditMemberForm({
  member,
}: {
  member: { id: string; firstName: string; lastName: string; phone: string; email: string | null; emailOptIn: boolean; birthday: string | null };
}) {
  const [state, action, pending] = useActionState(updateMember.bind(null, member.id), initial);
  const bm = member.birthday ? Number(member.birthday.slice(0, 2)) : "";
  const bd = member.birthday ? Number(member.birthday.slice(3, 5)) : "";
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label className={label} htmlFor="ed-first">Nombre</label>
        <input id="ed-first" name="firstName" defaultValue={member.firstName} required className={field} />
      </div>
      <div>
        <label className={label} htmlFor="ed-last">Apellido</label>
        <input id="ed-last" name="lastName" defaultValue={member.lastName} required className={field} />
      </div>
      <div>
        <label className={label} htmlFor="ed-phone">WhatsApp</label>
        <input id="ed-phone" name="phone" inputMode="tel" defaultValue={`+${member.phone}`} required className={field} />
      </div>
      <div>
        <label className={label} htmlFor="ed-email">Correo</label>
        <input id="ed-email" name="email" type="email" defaultValue={member.email ?? ""} className={field} />
      </div>
      <div className="flex gap-2">
        <div className="w-24">
          <label className={label} htmlFor="ed-day">Día</label>
          <select id="ed-day" name="day" defaultValue={String(bd)} className={field}>
            <option value="">—</option>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>{i + 1}</option>
            ))}
          </select>
        </div>
        <div className="min-w-0 flex-1">
          <label className={label} htmlFor="ed-month">Mes de cumpleaños</label>
          <select id="ed-month" name="month" defaultValue={String(bm)} className={field}>
            <option value="">—</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" name="optIn" defaultChecked={member.emailOptIn} className="h-4 w-4" />
        Acepta promociones por correo
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="rounded-full bg-wears-gold px-5 py-2 text-sm font-medium text-wears-black disabled:opacity-50">
          {pending ? "Guardando..." : "Guardar cambios"}
        </button>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-emerald-700">{state.success}</p>}
      </div>
    </form>
  );
}
