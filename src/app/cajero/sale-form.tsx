"use client";

import { useActionState, useRef, useEffect, useState } from "react";
import { registerCashierSale, transferToAllyByCashier, type FormState } from "./actions";
import ModelSizeSelect, { type SizedProduct } from "@/components/model-size-select";
import { formatUSD, formatVES } from "@/lib/inventory";
import ReceiptModal from "./receipt-modal";

const initialState: FormState = {};

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

type CartLine = {
  productId: string;
  name: string;
  size: string | null;
  description: string | null;
  unitPrice: number;
  quantity: number;
  commissionEligible: boolean;
  sellerId: string;
};

type PaymentMethodCode = "" | "EFECTIVO" | "BOLIVARES" | "USDT" | "BANESCO_PANAMA" | "CASHEA";
type BolivarTypeCode = "" | "PUNTO_DE_VENTA" | "PAGO_MOVIL" | "EFECTIVO";
type CasheaCurrency = "USD" | "VES";

type PaymentSplit = {
  key: number;
  method: PaymentMethodCode;
  amountUSD: string;
  bolivarType: BolivarTypeCode;
  /** Solo Cashea: en qué moneda pagó el cliente el inicial (amountUSD siempre se escribe en $; esto decide si se guarda/muestra también el equivalente en Bs y si pide punto de venta o pago móvil). */
  casheaCurrency: CasheaCurrency;
  /** Solo Cashea: número de orden/referencia que da Cashea. */
  casheaReference: string;
};

const PAYMENT_METHOD_OPTIONS: { value: PaymentMethodCode; label: string }[] = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "BOLIVARES", label: "Bolívares" },
  { value: "USDT", label: "USDT" },
  { value: "BANESCO_PANAMA", label: "Banesco Panamá" },
  { value: "CASHEA", label: "Cashea" },
];

let splitKeySeq = 0;
function newSplit(): PaymentSplit {
  return {
    key: ++splitKeySeq,
    method: "",
    amountUSD: "",
    bolivarType: "",
    casheaCurrency: "USD",
    casheaReference: "",
  };
}

export default function SaleForm({
  locations,
  defaultLocationId,
  products,
  allies,
  effectiveRate,
  sellers,
}: {
  locations: { id: string; name: string }[];
  defaultLocationId: string;
  products: SizedProduct[];
  allies: { id: string; businessName: string }[];
  effectiveRate: number | null;
  sellers: { id: string; name: string }[];
}) {
  const [mode, setMode] = useState<"sale" | "ally">("sale");
  const [splits, setSplits] = useState<PaymentSplit[]>([newSplit()]);

  const [saleState, saleAction, salePending] = useActionState(registerCashierSale, initialState);
  const [allyState, allyAction, allyPending] = useActionState(
    transferToAllyByCashier,
    initialState
  );

  const saleFormRef = useRef<HTMLFormElement>(null);
  const allyFormRef = useRef<HTMLFormElement>(null);

  const [pickerVersion, setPickerVersion] = useState(0);
  const [staged, setStaged] = useState<SizedProduct | undefined>();
  const [stagedPrice, setStagedPrice] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [isOnlineSale, setIsOnlineSale] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeError, setBarcodeError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<typeof saleState.receipt>(undefined);

  // Cada resultado de la acción es un objeto nuevo (aunque el mensaje se
  // repita entre dos ventas seguidas), así que comparamos su identidad en
  // vez del texto para no perdernos un envío exitoso.
  const [prevSaleState, setPrevSaleState] = useState(saleState);
  if (prevSaleState !== saleState) {
    setPrevSaleState(saleState);
    if (saleState.success && saleState.receipt) {
      setCart([]);
      setStaged(undefined);
      setStagedPrice("");
      setSplits([newSplit()]);
      setIsOnlineSale(false);
      setPickerVersion((v) => v + 1);
      setReceipt(saleState.receipt);
    }
  }

  const [prevAllyState, setPrevAllyState] = useState(allyState);
  if (prevAllyState !== allyState) {
    setPrevAllyState(allyState);
    if (allyState.success) setPickerVersion((v) => v + 1);
  }

  useEffect(() => {
    if (allyState.success) allyFormRef.current?.reset();
  }, [allyState.success]);

  function addToCart(product: SizedProduct, unitPrice: number) {
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          size: product.size,
          description: product.description ?? null,
          unitPrice,
          quantity: 1,
          commissionEligible: false,
          sellerId: "",
        },
      ];
    });
  }

  function handleAddStaged() {
    if (!staged) return;
    addToCart(staged, Number(stagedPrice) || staged.price || 0);
    setStaged(undefined);
    setStagedPrice("");
    setPickerVersion((v) => v + 1);
  }

  function handleBarcodeSubmit() {
    const code = barcodeInput.trim();
    if (!code) return;
    const match = products.find((p) => p.barcode === code);
    if (!match) {
      setBarcodeError("No encontramos ningún producto con ese código de barras.");
      return;
    }
    setBarcodeError(null);
    addToCart(match, match.price ?? 0);
    setBarcodeInput("");
  }

  function updateLine(productId: string, patch: Partial<CartLine>) {
    setCart((prev) => prev.map((l) => (l.productId === productId ? { ...l, ...patch } : l)));
  }

  function removeLine(productId: string) {
    setCart((prev) => prev.filter((l) => l.productId !== productId));
  }

  const total = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  function updateSplit(key: number, patch: Partial<PaymentSplit>) {
    setSplits((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }

  function addSplit() {
    setSplits((prev) => [...prev, newSplit()]);
  }

  function removeSplit(key: number) {
    setSplits((prev) => (prev.length > 1 ? prev.filter((s) => s.key !== key) : prev));
  }

  /**
   * Monto en dólares que representa un pago. El cajero siempre escribe el
   * monto en $ (incluso si el inicial de Cashea se recibió en bolívares, se
   * anota su equivalente en $ y el sistema muestra la conversión a Bs al
   * lado). Cuando es el único método y no es bolívares ni Cashea, se asume
   * el total del carrito (no hace falta escribirlo).
   */
  function splitUSD(split: PaymentSplit, isOnly: boolean): number {
    if (isOnly && split.method !== "BOLIVARES" && split.method !== "CASHEA") return total;
    return Number(split.amountUSD) || 0;
  }

  /**
   * Lo que Cashea financia en este pago: automático, no lo escribe el
   * cajero. Es lo que falta del total de la venta después de descontar el
   * inicial de este pago y lo cubierto por los demás métodos.
   */
  function casheaAutoFinanced(split: PaymentSplit): number {
    const isOnly = splits.length === 1;
    const inicial = splitUSD(split, isOnly);
    // Si hay otro pago con Cashea, se cuenta solo su inicial (no lo que él
    // mismo financiaría) para no calcular en círculo entre los dos.
    const othersCoverage = splits
      .filter((s) => s.key !== split.key)
      .reduce(
        (s, sp) => s + (sp.method === "CASHEA" ? splitUSD(sp, isOnly) : splitCoverageUSD(sp, isOnly)),
        0
      );
    return round2(Math.max(0, total - othersCoverage - inicial));
  }

  /** Lo que este pago cubre del total de la venta: para Cashea, inicial + lo financiado. */
  function splitCoverageUSD(split: PaymentSplit, isOnly: boolean): number {
    if (split.method === "CASHEA") {
      return round2(splitUSD(split, isOnly) + casheaAutoFinanced(split));
    }
    return splitUSD(split, isOnly);
  }

  const assignedUSD = splits.reduce(
    (s, sp) => s + splitCoverageUSD(sp, splits.length === 1),
    0
  );
  const remainingUSD = total - assignedUSD;
  const amountsMatch = Math.abs(remainingUSD) < 0.01;
  const missingBolivarType = splits.some(
    (s) =>
      (s.method === "BOLIVARES" || (s.method === "CASHEA" && s.casheaCurrency === "VES")) &&
      !s.bolivarType
  );
  const missingCasheaInfo = splits.some(
    (s) => s.method === "CASHEA" && !s.casheaReference.trim()
  );
  const missingSeller = cart.some((l) => l.commissionEligible && !l.sellerId);
  const showAssignedHint =
    splits.length > 1 || splits.some((s) => s.method === "BOLIVARES" || s.method === "CASHEA");

  return (
    <>
      <div className="mb-4 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setMode(mode === "ally" ? "sale" : "ally")}
          aria-pressed={mode === "ally"}
          className={`w-fit rounded-full px-5 py-2 text-sm font-medium transition ${
            mode === "ally"
              ? "bg-wears-black text-white shadow-sm hover:bg-wears-espresso"
              : "border border-wears-black/40 text-wears-black hover:bg-wears-black/5"
          }`}
        >
          {mode === "ally" ? "✓ Entrega aliado comercial" : "Entrega aliado comercial"}
        </button>

        {mode === "sale" && (
          <div className="flex flex-col gap-1 rounded-xl border border-dashed border-wears-gold/50 bg-wears-gold/5 p-3">
            <label className="text-xs font-medium text-wears-espresso/70">
              Escanea o escribe el código de barras del producto
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={barcodeInput}
                onChange={(e) => {
                  setBarcodeInput(e.target.value);
                  setBarcodeError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleBarcodeSubmit();
                  }
                }}
                placeholder="Código de barras"
                className="flex-1 rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={handleBarcodeSubmit}
                className="rounded-lg border border-wears-gold px-4 py-2 text-sm font-medium text-wears-black hover:bg-wears-gold/10"
              >
                Agregar
              </button>
            </div>
            {barcodeError && <p className="text-xs text-red-600">{barcodeError}</p>}
          </div>
        )}
      </div>

      {mode === "sale" ? (
        <form ref={saleFormRef} action={saleAction} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              name="locationId"
              required
              defaultValue={defaultLocationId}
              className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
            >
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>

            <ModelSizeSelect
              key={pickerVersion}
              products={products}
              onProductChange={(p) => {
                setStaged(p);
                setStagedPrice(p?.price !== undefined ? String(p.price) : "");
              }}
              className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
            />

            <div className="flex items-center gap-1">
              <span className="text-sm text-wears-espresso/60">$</span>
              <input
                type="number"
                step="0.01"
                min={0}
                value={stagedPrice}
                onChange={(e) => setStagedPrice(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddStaged();
                  }
                }}
                placeholder="Precio"
                className="w-full rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="button"
              onClick={handleAddStaged}
              disabled={!staged}
              className="rounded-lg border border-wears-gold px-4 py-2 text-sm font-medium text-wears-black hover:bg-wears-gold/10 disabled:opacity-40"
            >
              Agregar producto
            </button>
          </div>

          <label className="flex w-fit items-center gap-2 text-sm text-wears-espresso/70">
            <input
              type="checkbox"
              checked={isOnlineSale}
              onChange={(e) => setIsOnlineSale(e.target.checked)}
              className="h-4 w-4"
            />
            Venta en línea (pedido de Cueroswears.com)
          </label>
          <input type="hidden" name="isOnlineSale" value={isOnlineSale ? "true" : "false"} />

          {cart.length > 0 && (
            <div className="rounded-lg border border-wears-tan/30 p-3">
              <div className="flex flex-col divide-y divide-wears-tan/10">
                {cart.map((l) => (
                  <div
                    key={l.productId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-[10rem]">
                      <p className="text-sm font-medium text-wears-black">
                        {l.name}
                        {l.size && l.size !== "Única" && (
                          <span className="ml-1 text-xs font-normal text-wears-espresso/60">
                            Talla {l.size}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateLine(l.productId, { quantity: Math.max(1, l.quantity - 1) })
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-wears-tan/40 text-sm hover:border-wears-gold"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-sm">{l.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateLine(l.productId, { quantity: l.quantity + 1 })}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-wears-tan/40 text-sm hover:border-wears-gold"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="text-xs text-wears-espresso/60">$</span>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={l.unitPrice}
                        onChange={(e) =>
                          updateLine(l.productId, { unitPrice: Number(e.target.value) || 0 })
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.preventDefault();
                        }}
                        className="w-20 rounded-lg border border-wears-tan/30 px-2 py-1 text-sm"
                      />
                    </div>

                    <label className="flex items-center gap-1 text-xs text-wears-espresso/60">
                      <input
                        type="checkbox"
                        checked={l.commissionEligible}
                        onChange={(e) =>
                          updateLine(l.productId, {
                            commissionEligible: e.target.checked,
                            sellerId: e.target.checked ? l.sellerId : "",
                          })
                        }
                        className="h-3.5 w-3.5"
                      />
                      Comisión
                    </label>

                    {l.commissionEligible && (
                      <select
                        value={l.sellerId}
                        onChange={(e) => updateLine(l.productId, { sellerId: e.target.value })}
                        required
                        className="rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
                      >
                        <option value="" disabled>
                          Vendedor
                        </option>
                        {sellers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}

                    <p className="w-20 text-right text-sm font-semibold text-wears-black">
                      {formatUSD(l.unitPrice * l.quantity)}
                    </p>

                    <button
                      type="button"
                      onClick={() => removeLine(l.productId)}
                      aria-label="Quitar"
                      className="text-red-500 hover:text-red-700"
                    >
                      ✕
                    </button>

                    <input type="hidden" name="productId" value={l.productId} />
                    <input type="hidden" name="quantity" value={l.quantity} />
                    <input type="hidden" name="unitPrice" value={l.unitPrice} />
                    <input
                      type="hidden"
                      name="commissionEligible"
                      value={l.commissionEligible ? "true" : "false"}
                    />
                    <input type="hidden" name="sellerId" value={l.sellerId} />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-wears-tan/20 pt-2">
                <p className="font-medium text-wears-black">Total a cobrar</p>
                <p className="text-lg font-semibold text-emerald-600">{formatUSD(total)}</p>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 rounded-lg border border-wears-tan/30 p-3">
            <p className="text-sm font-medium text-wears-black">Forma de pago</p>
            {splits.map((split) => {
              const isOnly = splits.length === 1;
              const usdValue = splitUSD(split, isOnly);
              return (
                <div key={split.key} className="flex flex-wrap items-center gap-2">
                  <select
                    value={split.method}
                    onChange={(e) => {
                      const method = e.target.value as PaymentMethodCode;
                      const prefillUSD =
                        method === "BOLIVARES" && isOnly && !split.amountUSD
                          ? String(total)
                          : split.amountUSD;
                      updateSplit(split.key, { method, amountUSD: prefillUSD });
                    }}
                    required
                    className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
                  >
                    <option value="" disabled>
                      Tipo de pago
                    </option>
                    {PAYMENT_METHOD_OPTIONS.map((o) => (
                      <option
                        key={o.value}
                        value={o.value}
                        disabled={o.value === "BOLIVARES" && !effectiveRate}
                      >
                        {o.label}
                        {o.value === "BOLIVARES" && !effectiveRate ? " (tasa no disponible)" : ""}
                      </option>
                    ))}
                  </select>

                  {(!isOnly || split.method === "BOLIVARES" || split.method === "CASHEA") && split.method && (
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-wears-espresso/60">$</span>
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={split.amountUSD}
                        onChange={(e) => updateSplit(split.key, { amountUSD: e.target.value })}
                        placeholder={split.method === "CASHEA" ? "Inicial pagado" : "Monto"}
                        className="w-28 rounded-lg border border-wears-tan/30 px-2 py-1.5 text-sm"
                      />
                      {split.method === "CASHEA" && split.casheaCurrency === "VES" && effectiveRate && usdValue > 0 && (
                        <span className="text-xs text-wears-espresso/50">
                          ≈ {formatVES(usdValue * effectiveRate)}
                        </span>
                      )}
                    </div>
                  )}

                  {split.method === "BOLIVARES" && (
                    <>
                      {effectiveRate && usdValue > 0 && (
                        <span className="text-xs text-wears-espresso/50">
                          ≈ {formatVES(usdValue * effectiveRate)} (tasa {effectiveRate.toFixed(2)})
                        </span>
                      )}
                      <select
                        value={split.bolivarType}
                        onChange={(e) =>
                          updateSplit(split.key, { bolivarType: e.target.value as BolivarTypeCode })
                        }
                        required
                        className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
                      >
                        <option value="" disabled>
                          Punto de venta o pago móvil
                        </option>
                        <option value="PUNTO_DE_VENTA">Punto de venta</option>
                        <option value="PAGO_MOVIL">Pago móvil</option>
                      </select>
                    </>
                  )}

                  {split.method === "CASHEA" && (
                    <div className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-wears-gold/5 p-2">
                      <div className="flex items-center gap-1 text-xs">
                        <span className="text-wears-espresso/60">Inicial pagado en:</span>
                        <button
                          type="button"
                          onClick={() => updateSplit(split.key, { casheaCurrency: "USD", bolivarType: "" })}
                          className={`rounded-full border px-2.5 py-1 ${
                            split.casheaCurrency === "USD"
                              ? "border-wears-gold bg-wears-gold text-wears-black"
                              : "border-wears-tan/40"
                          }`}
                        >
                          Efectivo $
                        </button>
                        <button
                          type="button"
                          disabled={!effectiveRate}
                          onClick={() => updateSplit(split.key, { casheaCurrency: "VES" })}
                          className={`rounded-full border px-2.5 py-1 disabled:cursor-not-allowed disabled:opacity-40 ${
                            split.casheaCurrency === "VES"
                              ? "border-wears-gold bg-wears-gold text-wears-black"
                              : "border-wears-tan/40"
                          }`}
                        >
                          Bolívares
                        </button>
                      </div>

                      {split.casheaCurrency === "VES" && (
                        <select
                          value={split.bolivarType}
                          onChange={(e) =>
                            updateSplit(split.key, { bolivarType: e.target.value as BolivarTypeCode })
                          }
                          required
                          className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
                        >
                          <option value="" disabled>
                            Punto de venta o pago móvil
                          </option>
                          <option value="PUNTO_DE_VENTA">Punto de venta</option>
                          <option value="PAGO_MOVIL">Pago móvil</option>
                        </select>
                      )}

                      <div className="flex items-center gap-1">
                        <span className="text-xs text-wears-espresso/60">Financia Cashea</span>
                        <b className="text-sm text-wears-black">{formatUSD(casheaAutoFinanced(split))}</b>
                        <span className="text-xs text-wears-espresso/40">(automático)</span>
                      </div>

                      <input
                        type="text"
                        value={split.casheaReference}
                        onChange={(e) => updateSplit(split.key, { casheaReference: e.target.value })}
                        placeholder="N.º de orden Cashea"
                        required
                        className="w-36 rounded-lg border border-wears-tan/30 px-2 py-1.5 text-sm"
                      />
                    </div>
                  )}

                  {splits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSplit(split.key)}
                      aria-label="Quitar método de pago"
                      className="text-red-500 hover:text-red-700"
                    >
                      ✕
                    </button>
                  )}

                  <input type="hidden" name="splitMethod" value={split.method} />
                  <input type="hidden" name="splitAmountUSD" value={usdValue} />
                  <input
                    type="hidden"
                    name="splitBolivarType"
                    value={
                      split.method === "BOLIVARES"
                        ? split.bolivarType
                        : split.method === "CASHEA"
                          ? split.casheaCurrency === "VES"
                            ? split.bolivarType
                            : "EFECTIVO"
                          : ""
                    }
                  />
                  <input
                    type="hidden"
                    name="splitCasheaCurrency"
                    value={split.method === "CASHEA" ? split.casheaCurrency : ""}
                  />
                  <input
                    type="hidden"
                    name="splitCasheaFinancedUSD"
                    value={split.method === "CASHEA" ? casheaAutoFinanced(split) : 0}
                  />
                  <input
                    type="hidden"
                    name="splitReference"
                    value={split.method === "CASHEA" ? split.casheaReference : ""}
                  />
                </div>
              );
            })}

            <button
              type="button"
              onClick={addSplit}
              className="w-fit text-xs font-medium text-wears-gold hover:underline"
            >
              + Agregar otro método de pago
            </button>

            {showAssignedHint && (
              <p className={`text-xs ${amountsMatch ? "text-emerald-600" : "text-amber-600"}`}>
                Asignado: {formatUSD(assignedUSD)} de {formatUSD(total)}
                {!amountsMatch &&
                  ` — faltan ${formatUSD(remainingUSD)} por asignar`}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={
                salePending ||
                cart.length === 0 ||
                !amountsMatch ||
                missingBolivarType ||
                missingCasheaInfo ||
                missingSeller
              }
              className="rounded-full bg-wears-gold px-5 py-2 text-sm font-medium text-wears-black hover:bg-wears-tan disabled:opacity-50"
            >
              {salePending ? "Registrando..." : "Registrar venta"}
            </button>
            {saleState.error && <p className="text-sm text-red-600">{saleState.error}</p>}
          </div>
        </form>
      ) : (
        <form ref={allyFormRef} action={allyAction} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              name="allyId"
              required
              defaultValue=""
              className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
            >
              <option value="" disabled>
                Aliado comercial
              </option>
              {allies.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.businessName}
                </option>
              ))}
            </select>

            <ModelSizeSelect
              key={`ally-${pickerVersion}`}
              name="productId"
              products={products}
              className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
            />

            <input
              name="quantity"
              type="number"
              min={1}
              defaultValue={1}
              placeholder="Cantidad"
              required
              className="rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={allyPending}
              className="rounded-full bg-wears-black px-5 py-2 text-sm font-medium text-white hover:bg-wears-espresso disabled:opacity-50"
            >
              {allyPending ? "Transfiriendo..." : "Transferir a aliado"}
            </button>
          </div>
          {allyState.error && <p className="text-sm text-red-600">{allyState.error}</p>}
          {allyState.success && <p className="text-sm text-emerald-600">{allyState.success}</p>}
        </form>
      )}

      {receipt && <ReceiptModal receipt={receipt} onClose={() => setReceipt(undefined)} />}
    </>
  );
}
