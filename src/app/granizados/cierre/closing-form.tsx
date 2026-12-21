"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveGranizadoClosing } from "../actions";
import { PAYMENT_METHODS, formatMoney, round2, type PaymentMethodCode } from "../menu";

export default function ClosingForm({
  dayStart,
  cashierUserId,
  cashierLabel,
  expected,
}: {
  dayStart: string;
  cashierUserId: string | null;
  cashierLabel: string;
  expected: Record<PaymentMethodCode, number>;
}) {
  const router = useRouter();
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});

  async function handleSave() {
    setPending(true);
    setMsg({});
    const countedNumbers: Partial<Record<PaymentMethodCode, number>> = {};
    for (const m of PAYMENT_METHODS) {
      const raw = counted[m.key];
      if (raw !== undefined && raw !== "") countedNumbers[m.key] = round2(Number(raw));
    }
    const result = await saveGranizadoClosing({
      dayStart,
      cashierUserId,
      cashierLabel,
      counted: countedNumbers,
      notes,
    });
    setPending(false);
    if (result.error) {
      setMsg({ err: result.error });
      return;
    }
    setMsg({ ok: result.success });
    setCounted({});
    setNotes("");
    router.refresh();
  }

  return (
    <div>
      <div className="mb-1 grid grid-cols-3 gap-3 text-xs font-semibold text-wears-espresso/60">
        <span>Método</span>
        <span>Esperado</span>
        <span>Contado</span>
      </div>
      {PAYMENT_METHODS.map((m) => {
        const raw = counted[m.key];
        const hasValue = raw !== undefined && raw !== "";
        const diff = hasValue ? round2(Number(raw) - expected[m.key]) : null;
        return (
          <div key={m.key} className="border-b border-wears-tan/10 py-2">
            <div className="grid grid-cols-3 items-center gap-3">
              <span className="text-sm">{m.label}</span>
              <span className="text-right font-semibold">{formatMoney(expected[m.key], m.currency)}</span>
              <input
                type="number"
                step="0.01"
                value={raw ?? ""}
                onChange={(e) => setCounted({ ...counted, [m.key]: e.target.value })}
                placeholder="Contar"
                className="rounded-lg border border-wears-tan/30 px-2 py-1.5 text-right text-sm"
              />
            </div>
            {diff !== null && (
              <p className={`text-right text-xs font-semibold ${diff === 0 ? "text-emerald-600" : "text-red-600"}`}>
                {diff === 0
                  ? "Cuadra"
                  : `${diff > 0 ? "Sobra " : "Falta "}${formatMoney(Math.abs(diff), m.currency)}`}
              </p>
            )}
          </div>
        );
      })}

      <label className="mb-1 mt-4 block text-sm font-semibold text-wears-espresso/70">Notas</label>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Ej.: billete roto, pago móvil pendiente por confirmar"
        className="min-h-20 w-full rounded-xl border border-wears-tan/30 p-2.5 text-sm"
      />
      <button
        type="button"
        onClick={handleSave}
        disabled={pending}
        className="mt-3 min-h-[56px] w-full rounded-2xl bg-wears-gold px-5 font-bold text-wears-black disabled:opacity-50"
      >
        {pending ? "Guardando..." : "Guardar cierre"}
      </button>
      {msg.err && <p className="mt-2 text-sm font-semibold text-red-600">{msg.err}</p>}
      {msg.ok && <p className="mt-2 text-sm font-semibold text-emerald-600">{msg.ok}</p>}
    </div>
  );
}
