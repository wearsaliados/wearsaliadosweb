"use client";

import { useActionState, useState } from "react";
import { saveProfile, submitReview, type PublicFormState } from "../actions";
import { MONTHS } from "@/lib/crew-ranks";

const initial: PublicFormState = {};
const field = "min-h-[48px] w-full min-w-0 rounded-xl border border-wears-tan/40 bg-white px-3 text-base";

export function ProfileForm({ token, needBirthday, needEmail }: { token: string; needBirthday: boolean; needEmail: boolean }) {
  const [state, action, pending] = useActionState(saveProfile.bind(null, token), initial);
  if (state.success) return <p className="font-medium text-emerald-700">{state.success}</p>;
  return (
    <form action={action} className="flex flex-col gap-4">
      {needBirthday && (
        <div>
          <p className="mb-2 text-sm font-semibold">Tu cumpleaños, para enviarte un regalo de nuestra parte</p>
          <div className="flex gap-3">
            <div className="w-24">
              <label className="mb-1 block text-sm" htmlFor="bd-day">Día</label>
              <select id="bd-day" name="day" required className={field} defaultValue="">
                <option value="" disabled>—</option>
                {Array.from({ length: 31 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>{i + 1}</option>
                ))}
              </select>
            </div>
            <div className="min-w-0 flex-1">
              <label className="mb-1 block text-sm" htmlFor="bd-month">Mes</label>
              <select id="bd-month" name="month" required className={field} defaultValue="">
                <option value="" disabled>—</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i + 1}>{m}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
      {needEmail && (
        <div>
          <label className="mb-1 block text-sm font-semibold" htmlFor="pf-email">
            Tu correo, para promociones, eventos y descuentos
          </label>
          <input id="pf-email" name="email" type="email" required autoComplete="email" placeholder="tucorreo@gmail.com" className={field} />
          <label className="mt-2 flex items-start gap-2 text-sm text-wears-espresso/80">
            <input type="checkbox" name="optIn" defaultChecked className="mt-1 h-4 w-4" />
            Quiero recibir promociones, eventos y descuentos de Wears. Puedo darme de baja cuando quiera.
          </label>
        </div>
      )}
      <button type="submit" disabled={pending} className="min-h-[52px] rounded-xl bg-wears-gold px-5 font-bold text-wears-black disabled:opacity-60">
        {pending ? "Guardando..." : "Guardar"}
      </button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

/** Reduce la foto en el teléfono antes de subirla (más rápida y liviana). */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "resena.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function ReviewForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(submitReview.bind(null, token), initial);
  const [stars, setStars] = useState(5);
  const [preparing, setPreparing] = useState(false);

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const f = input.files?.[0];
    if (!f) return;
    setPreparing(true);
    const small = await shrink(f);
    const dt = new DataTransfer();
    dt.items.add(small);
    input.files = dt.files;
    setPreparing(false);
  }

  if (state.success) return <p className="font-medium text-emerald-700">{state.success}</p>;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="stars" value={stars} />
      <div className="flex gap-1" role="radiogroup" aria-label="Calificación">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={`${n} de 5`}
            onClick={() => setStars(n)}
            className={`h-12 w-12 text-3xl ${n <= stars ? "text-wears-gold" : "text-wears-tan/30"}`}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        name="text"
        required
        maxLength={400}
        rows={3}
        placeholder="¿Qué compraste y qué te pareció?"
        aria-label="Tu reseña"
        className="w-full rounded-xl border border-wears-tan/40 bg-white p-3 text-base"
      />
      <label className="flex min-h-[48px] cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-wears-tan/50 px-3 text-sm font-semibold text-wears-espresso">
        <input type="file" name="photo" accept="image/*" onChange={onPhoto} className="sr-only" />
        {preparing ? "Preparando foto..." : "Agregar foto con tu producto Wears (opcional)"}
      </label>
      <button type="submit" disabled={pending || preparing} className="min-h-[52px] rounded-xl bg-wears-black px-5 font-bold text-wears-cream disabled:opacity-60">
        {pending ? "Enviando..." : "Enviar reseña"}
      </button>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
