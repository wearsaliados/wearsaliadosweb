"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { registerGranizadoExpense, type FormState } from "./actions";
import { PAYMENT_METHODS, PAYMENT_METHOD_BY_KEY, formatUSD, type PaymentMethodCode } from "../menu";

const initialState: FormState = {};

export default function ExpenseForm({ effectiveRate }: { effectiveRate: number | null }) {
  const [state, formAction, pending] = useActionState(registerGranizadoExpense, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodCode>("EFECTIVO_USD");
  const [amount, setAmount] = useState("");

  const [handledSuccess, setHandledSuccess] = useState(state.success);
  if (state.success !== handledSuccess) {
    setHandledSuccess(state.success);
    if (state.success) {
      setPaymentMethod("EFECTIVO_USD");
      setAmount("");
    }
  }

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state.success]);

  const amountNumber = Number(amount) || 0;
  const isVES = PAYMENT_METHOD_BY_KEY[paymentMethod].currency === "VES";
  const needsRate = isVES;

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select
          name="type"
          required
          defaultValue="GASTO"
          className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
        >
          <option value="GASTO">Gasto</option>
          <option value="INVERSION">Inversión</option>
        </select>

        <select
          name="paymentMethod"
          required
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodCode)}
          className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
        >
          {PAYMENT_METHODS.map((m) => (
            <option key={m.key} value={m.key} disabled={m.currency === "VES" && !effectiveRate}>
              {m.label}
              {m.currency === "VES" && !effectiveRate ? " (tasa no disponible)" : ""}
            </option>
          ))}
        </select>
      </div>

      <input
        name="description"
        placeholder="Descripción (ej.: compra de vasos, hielo, pago a proveedor)"
        required
        className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
      />

      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-1">
          <span className="text-sm text-wears-espresso/60">{isVES ? "Bs" : "$"}</span>
          <input
            name="amount"
            type="number"
            step="0.01"
            min={0}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Monto"
            required
            className="w-full rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
          />
        </div>
        {isVES && effectiveRate && amountNumber > 0 && (
          <span className="text-xs text-wears-espresso/60">
            ≈ {formatUSD(amountNumber / effectiveRate)} (tasa {effectiveRate.toFixed(2)})
          </span>
        )}
      </div>

      <label className="flex flex-col gap-1 text-sm text-wears-espresso/70">
        Factura o comprobante (opcional, imagen o PDF)
        <input
          name="receipt"
          type="file"
          accept="image/*,application/pdf"
          className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
        />
      </label>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || (needsRate && !effectiveRate)}
          className="rounded-full bg-wears-gold px-5 py-2 text-sm font-medium text-wears-black hover:bg-wears-tan disabled:opacity-50"
        >
          {pending ? "Registrando..." : "Registrar gasto"}
        </button>
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state.success && <p className="text-sm text-emerald-600">{state.success}</p>}
      </div>
    </form>
  );
}
