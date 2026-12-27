"use client";

import { useEffect, useState } from "react";
import {
  MENU,
  PAYMENT_METHODS,
  PAYMENT_METHOD_BY_KEY,
  SABORES,
  AFTER_SABORES,
  TOPPINGS,
  TOPPING_PRICE_FLAT,
  SIZES,
  sizesFor,
  unitPriceFor,
  cartTotal,
  round2,
  formatUSD,
  formatVES,
  formatMoney,
  type MenuItem,
  type SizeOption,
  type PaymentMethodCode,
} from "./menu";
import { registerGranizadoSale } from "./actions";
import CrewBox from "@/components/crew-box";

const CART_KEY = "granizados-ticket";

type LocalCartLine = {
  key: string;
  productId: string;
  category: MenuItem["category"];
  name: string;
  sabor: string;
  sizeKey: string;
  sizeLabel: string;
  oz: number;
  toppings: string[];
  quantity: number;
  unitPrice: number;
  reference: string;
  hasAlcohol: boolean;
};

function lineDesc(l: LocalCartLine): string {
  const parts = [
    l.sabor,
    l.sizeLabel ? (l.sizeLabel.includes("oz") ? l.sizeLabel : `${l.sizeLabel} ${l.oz} oz`) : "",
    l.toppings.length ? "+ " + l.toppings.join(", ") : "",
    l.hasAlcohol ? "Con alcohol" : "",
    l.reference ? "Ref.: " + l.reference : "",
  ];
  return parts.filter(Boolean).join(" · ");
}

function loadCart(): LocalCartLine[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    return raw ? (JSON.parse(raw) as LocalCartLine[]) : [];
  } catch {
    return [];
  }
}
function saveCart(cart: LocalCartLine[]) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // ignorar: si no se puede guardar localmente, el ticket igual funciona en esta sesión
  }
}

let keySeq = 0;

type BuilderState = {
  item: MenuItem;
  sizes: SizeOption[] | null;
  size: SizeOption | null;
  sabor: string;
  toppings: string[];
  qty: number;
  reference: string;
  hasAlcohol: boolean;
  error: string;
};

function Sheet({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-black/60 p-3 sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[calc(100dvh-24px)] w-full max-w-lg overflow-auto rounded-3xl bg-white p-5 text-wears-black shadow-xl"
      >
        <h3 className="text-2xl font-extrabold">{title}</h3>
        {sub && <p className="mb-3 mt-1 text-sm text-wears-espresso/60">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  disabled,
  children,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  sub?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`min-h-[46px] rounded-xl border-2 px-3.5 py-1.5 text-left text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "border-wears-gold bg-wears-gold text-wears-black"
          : "border-wears-tan/40 bg-transparent text-wears-black hover:border-wears-gold"
      }`}
    >
      {children}
      {sub && <small className="block text-xs font-medium opacity-70">{sub}</small>}
    </button>
  );
}

export default function SaleBuilder({
  effectiveRate,
  rateSource,
  drinks,
}: {
  effectiveRate: number | null;
  rateSource: "manual" | "bcv" | "bcv_stale" | null;
  drinks: { id: string; name: string; price: number; quantity: number }[];
}) {
  const [cart, setCart] = useState<LocalCartLine[]>(() =>
    typeof window === "undefined" ? [] : loadCart()
  );
  const [builder, setBuilder] = useState<BuilderState | null>(null);
  const [pay, setPay] = useState<{
    met: PaymentMethodCode | null;
    list: { method: PaymentMethodCode; amount: number; reference: string; amountUSD: number }[];
    err: string;
    changeCurrency: "USD" | "VES";
    amountInput: string;
    referenceInput: string;
  } | null>(null);
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof registerGranizadoSale>>["success"] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const total = cartTotal(cart.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity })));
  const totalBs = effectiveRate ? round2(total * effectiveRate) : 0;

  function openBuilder(item: MenuItem) {
    const sizes = sizesFor(item, false);
    const defaultSize = item.kind === "gratis" ? SIZES[0] : sizes ? sizes[sizes.length - 1] : null;
    setBuilder({
      item,
      sizes,
      size: defaultSize,
      sabor: item.sabor ?? "",
      toppings: [],
      qty: 1,
      reference: "",
      hasAlcohol: false,
      error: "",
    });
  }

  /** Al marcar/desmarcar "con alcohol" en un regalo o canje, cambia la lista de tamaños válidos (la Carta After solo viene en 12/16 oz) y se reinicia el sabor elegido, que ya no sería válido en la otra lista. */
  function setBuilderAlcohol(hasAlcohol: boolean) {
    if (!builder) return;
    const sizes = sizesFor(builder.item, hasAlcohol);
    setBuilder({
      ...builder,
      hasAlcohol,
      sizes,
      size: sizes ? sizes[sizes.length - 1] : null,
      sabor: "",
      error: "",
    });
  }

  function builderUnitPrice(b: BuilderState): number {
    return unitPriceFor(b.item, b.size, b.toppings, b.sabor);
  }

  function addBuilderToCart() {
    if (!builder) return;
    const b = builder;
    if ((b.item.kind === "gratis" || b.item.kind === "canje") && !b.sabor) {
      setBuilder({ ...b, error: "Elige el sabor." });
      return;
    }
    if (b.item.kind === "after" && b.item.liquorOptions && !b.sabor) {
      setBuilder({ ...b, error: "Elige el licor." });
      return;
    }
    if (b.item.kind === "gratis" && !b.reference.trim()) {
      setBuilder({ ...b, error: "Anota qué producto Wears compró el cliente." });
      return;
    }
    const line: LocalCartLine = {
      key: "l" + ++keySeq,
      productId: b.item.id,
      category: b.item.category,
      name: b.item.name,
      sabor: b.sabor,
      sizeKey: b.size?.key ?? "",
      sizeLabel: b.size?.name ?? "",
      oz: b.size?.oz ?? b.item.fixedOz ?? 16,
      toppings: b.toppings.slice(),
      quantity: b.qty,
      unitPrice: builderUnitPrice(b),
      reference: b.item.kind === "gratis" ? b.reference.trim() : "",
      hasAlcohol: (b.item.kind === "gratis" || b.item.kind === "canje") && b.hasAlcohol,
    };
    setCart((prev) => [...prev, line]);
    setBuilder(null);
  }

  function updateLineQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0)
    );
  }

  function addDrinkToCart(drink: { id: string; name: string; price: number; quantity: number }) {
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === drink.id && l.category === "BEBIDA");
      const inCart = existing?.quantity ?? 0;
      if (inCart + 1 > drink.quantity) return prev;
      if (existing) {
        return prev.map((l) => (l.key === existing.key ? { ...l, quantity: l.quantity + 1 } : l));
      }
      const line: LocalCartLine = {
        key: "l" + ++keySeq,
        productId: drink.id,
        category: "BEBIDA",
        name: drink.name,
        sabor: "",
        sizeKey: "",
        sizeLabel: "",
        oz: 0,
        toppings: [],
        quantity: 1,
        unitPrice: drink.price,
        reference: "",
        hasAlcohol: false,
      };
      return [...prev, line];
    });
  }

  function openPay() {
    if (!cart.length) return;
    setPay({ met: null, list: [], err: "", changeCurrency: "USD", amountInput: "", referenceInput: "" });
  }

  const payPaid = pay ? round2(pay.list.reduce((s, p) => s + p.amountUSD, 0)) : 0;
  const payFalta = pay ? round2(Math.max(0, total - payPaid)) : total;
  const paySobra = pay ? round2(Math.max(0, payPaid - total)) : 0;

  function suggestedAmount(method: PaymentMethodCode): string {
    const def = PAYMENT_METHOD_BY_KEY[method];
    const suggestion = def.currency === "VES" ? round2(payFalta * (effectiveRate ?? 0)) : payFalta;
    return suggestion > 0 ? String(suggestion) : "";
  }

  function selectPayMethod(method: PaymentMethodCode) {
    if (!pay) return;
    setPay({ ...pay, met: method, amountInput: suggestedAmount(method), referenceInput: "", err: "" });
  }

  function addPayment() {
    if (!pay || !pay.met) return;
    const def = PAYMENT_METHOD_BY_KEY[pay.met];
    const amount = round2(Number(pay.amountInput));
    if (!(amount > 0)) {
      setPay({ ...pay, err: "Escribe el monto recibido." });
      return;
    }
    const reference = pay.referenceInput.trim();
    if (def.requiresReference && !reference) {
      setPay({ ...pay, err: "Anota la referencia del pago." });
      return;
    }
    const amountUSD = def.currency === "VES" ? round2(amount / (effectiveRate || 1)) : amount;
    setPay({
      ...pay,
      list: [...pay.list, { method: pay.met, amount, reference, amountUSD }],
      met: null,
      amountInput: "",
      referenceInput: "",
      err: "",
    });
  }

  function removePayment(i: number) {
    if (!pay) return;
    setPay({ ...pay, list: pay.list.filter((_, idx) => idx !== i) });
  }

  async function confirmSale() {
    if (!pay || saving) return;
    setSaving(true);
    const result = await registerGranizadoSale({
      cart: cart.map((l) => ({
        productId: l.productId,
        sizeKey: l.sizeKey,
        sabor: l.sabor,
        reference: l.reference,
        toppings: l.toppings,
        quantity: l.quantity,
        hasAlcohol: l.hasAlcohol,
      })),
      payments: pay.list.map((p) => ({ method: p.method, amount: p.amount, reference: p.reference })),
      changeCurrency: paySobra > 0.01 ? pay.changeCurrency : null,
    });
    setSaving(false);
    if (result.error) {
      setPay({ ...pay, err: result.error });
      return;
    }
    setCart([]);
    setPay(null);
    setReceipt(result.success ?? null);
  }

  const staleWarning =
    rateSource === "bcv_stale"
      ? "La tasa BCV no se pudo actualizar hoy; se está usando la última que funcionó. Verifícala en Configuración antes de cobrar en bolívares."
      : rateSource === null
        ? "No hay ninguna tasa de bolívares disponible. Pide al administrador que coloque una en Configuración."
        : null;

  return (
    <div>
      {staleWarning && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800">{staleWarning}</p>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <section>
          <h1 className="text-3xl font-extrabold text-wears-black sm:text-4xl">Caja — Club Wears</h1>
          <p className="mb-4 mt-1 text-wears-espresso/60">Toca un producto para agregarlo al ticket.</p>
          {MENU.map((cat) => (
            <div key={cat.id} className="mb-6">
              <h2 className="mb-2 flex items-baseline justify-between gap-2 text-xl font-extrabold text-wears-black">
                {cat.label}
                <small className="text-sm font-semibold text-wears-gold">{cat.note}</small>
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {cat.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openBuilder(item)}
                    className={`flex min-h-[92px] flex-col justify-between gap-1.5 rounded-2xl border-2 p-3.5 text-left shadow-sm ${
                      cat.night
                        ? "border-wears-black bg-wears-black text-wears-cream"
                        : cat.promo
                          ? "border-dashed border-wears-gold bg-white"
                          : "border-transparent bg-white hover:border-wears-gold"
                    }`}
                  >
                    <b className="text-base leading-tight">{item.name}</b>
                    <span className={`text-xs ${cat.night ? "text-wears-sand/70" : "text-wears-espresso/60"}`}>
                      {item.description}
                    </span>
                    {item.kind === "fixed" && (
                      <i className="not-italic font-bold text-wears-gold">{formatUSD(item.fixedPrice ?? 0)}</i>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {drinks.length > 0 && (
            <div className="mb-6">
              <h2 className="mb-2 flex items-baseline justify-between gap-2 text-xl font-extrabold text-wears-black">
                Bebidas
                <small className="text-sm font-semibold text-wears-gold">Polar y refrescos</small>
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {drinks.map((d) => {
                  const inCart = cart.find((l) => l.productId === d.id && l.category === "BEBIDA")?.quantity ?? 0;
                  const outOfStock = inCart >= d.quantity;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => addDrinkToCart(d)}
                      disabled={outOfStock}
                      className="flex min-h-[92px] flex-col justify-between gap-1.5 rounded-2xl border-2 border-transparent bg-white p-3.5 text-left shadow-sm hover:border-wears-gold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <b className="text-base leading-tight">{d.name}</b>
                      <span className="text-xs text-wears-espresso/60">
                        {outOfStock ? "Agotado" : `Quedan ${d.quantity - inCart}`}
                      </span>
                      <i className="not-italic font-bold text-wears-gold">{formatUSD(d.price)}</i>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <aside className="hidden self-start rounded-3xl bg-white p-5 shadow-sm lg:sticky lg:top-3 lg:block">
          <TicketPanel
            cart={cart}
            total={total}
            totalBs={totalBs}
            effectiveRate={effectiveRate}
            onQty={updateLineQty}
            onClear={() => setCart([])}
            onPay={openPay}
          />
        </aside>
      </div>

      {/* Barra fija en teléfono */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 bg-wears-black px-4 py-2.5 text-wears-cream lg:hidden">
        <div>
          <div className="text-xs text-wears-sand/70">
            {cart.reduce((s, l) => s + l.quantity, 0)} artículo(s)
          </div>
          <b className="text-xl font-bold">{formatUSD(total)}</b>
        </div>
        <button
          type="button"
          onClick={openPay}
          disabled={!cart.length}
          className="min-h-[48px] rounded-2xl bg-wears-gold px-5 font-bold text-wears-black disabled:opacity-40"
        >
          Cobrar
        </button>
      </div>
      <div className="h-20 lg:hidden" />

      {/* Carrito en teléfono (debajo del menú) */}
      <div className="mt-6 rounded-3xl bg-white p-5 shadow-sm lg:hidden">
        <TicketPanel
          cart={cart}
          total={total}
          totalBs={totalBs}
          effectiveRate={effectiveRate}
          onQty={updateLineQty}
          onClear={() => setCart([])}
          onPay={openPay}
        />
      </div>

      {builder && (
        <Sheet
          title={builder.item.name}
          sub={
            builder.item.kind === "after"
              ? "Carta After · confirma que el cliente es mayor de 18 años"
              : builder.item.kind === "gratis"
                ? "Grumete, Marinero o Capitán sin costo al comprar un producto Wears. Los toppings y el recargo del sabor de temporada se cobran."
                : builder.item.kind === "canje"
                  ? "Granizado sin costo al completar los 6 sellos del Soporte Wears. Los toppings y el recargo del sabor de temporada se cobran."
                  : builder.item.description
          }
          onClose={() => setBuilder(null)}
        >
          {(builder.item.kind === "gratis" || builder.item.kind === "canje") && (
            <>
              <p className="mb-1.5 mt-3 text-sm font-semibold text-wears-espresso/70">¿Con alcohol?</p>
              <div className="flex flex-wrap gap-2">
                <Chip active={!builder.hasAlcohol} onClick={() => setBuilderAlcohol(false)}>
                  Sin alcohol
                </Chip>
                <Chip active={builder.hasAlcohol} onClick={() => setBuilderAlcohol(true)}>
                  Con alcohol (Carta After)
                </Chip>
              </div>

              <p className="mb-1.5 mt-3 text-sm font-semibold text-wears-espresso/70">Sabor</p>
              <div className="flex flex-wrap gap-2">
                {(builder.hasAlcohol ? AFTER_SABORES : SABORES).map((s) => (
                  <Chip key={s} active={builder.sabor === s} onClick={() => setBuilder({ ...builder, sabor: s, error: "" })}>
                    {s}
                  </Chip>
                ))}
              </div>
            </>
          )}

          {builder.item.kind === "after" && builder.item.liquorOptions && (
            <>
              <p className="mb-1.5 mt-3 text-sm font-semibold text-wears-espresso/70">Licor</p>
              <div className="flex flex-wrap gap-2">
                {builder.item.liquorOptions.map((opt) => (
                  <Chip key={opt} active={builder.sabor === opt} onClick={() => setBuilder({ ...builder, sabor: opt, error: "" })}>
                    {opt}
                  </Chip>
                ))}
              </div>
            </>
          )}

          {builder.sizes && builder.sizes.length > 1 && (
            <>
              <p className="mb-1.5 mt-3 text-sm font-semibold text-wears-espresso/70">Tamaño</p>
              <div className="flex flex-wrap gap-2">
                {builder.sizes.map((s) => {
                  const isGift = builder.item.kind === "canje" || builder.item.kind === "gratis";
                  const giftPrice = isGift ? unitPriceFor(builder.item, s, [], builder.sabor) : 0;
                  return (
                    <Chip
                      key={s.key}
                      active={builder.size?.key === s.key}
                      onClick={() => setBuilder({ ...builder, size: s })}
                      sub={
                        isGift
                          ? giftPrice > 0
                            ? `Gratis + ${formatUSD(giftPrice)}`
                            : "Gratis"
                          : formatUSD(unitPriceFor(builder.item, s, []))
                      }
                    >
                      {s.name}
                      {builder.item.kind !== "after" ? ` · ${s.oz} oz` : ""}
                    </Chip>
                  );
                })}
              </div>
            </>
          )}

          <p className="mb-1.5 mt-3 text-sm font-semibold text-wears-espresso/70">
            Toppings extra · {formatUSD(TOPPING_PRICE_FLAT)} c/u
          </p>
          <div className="flex flex-wrap gap-2">
            {TOPPINGS.map((t) => {
              const active = builder.toppings.includes(t);
              return (
                <Chip
                  key={t}
                  active={active}
                  onClick={() =>
                    setBuilder({
                      ...builder,
                      toppings: active ? builder.toppings.filter((x) => x !== t) : [...builder.toppings, t],
                    })
                  }
                >
                  {t}
                </Chip>
              );
            })}
          </div>

          {builder.item.kind === "gratis" && (
            <>
              <label className="mb-1 mt-3 block text-sm font-semibold text-wears-espresso/70" htmlFor="bRef">
                N.º de factura o producto Wears comprado
              </label>
              <input
                id="bRef"
                type="text"
                value={builder.reference}
                onChange={(e) => setBuilder({ ...builder, reference: e.target.value, error: "" })}
                placeholder="Ej.: Zueco Cala talla 40"
                className="w-full rounded-xl border border-wears-tan/40 px-3 py-2.5 text-base"
              />
            </>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setBuilder({ ...builder, qty: Math.max(1, builder.qty - 1) })}
                className="h-10 w-10 rounded-xl border border-wears-tan/40 font-bold"
              >
                −
              </button>
              <b className="w-7 text-center">{builder.qty}</b>
              <button
                type="button"
                onClick={() => setBuilder({ ...builder, qty: builder.qty + 1 })}
                className="h-10 w-10 rounded-xl border border-wears-tan/40 font-bold"
              >
                +
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBuilder(null)}
                className="min-h-[44px] rounded-xl border-2 border-wears-tan/40 px-4 font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={addBuilderToCart}
                className="min-h-[56px] rounded-2xl bg-wears-gold px-5 font-bold text-wears-black"
              >
                Agregar · {formatUSD(builderUnitPrice(builder) * builder.qty)}
              </button>
            </div>
          </div>
          {builder.error && <p className="mt-2 font-semibold text-red-600">{builder.error}</p>}
        </Sheet>
      )}

      {pay && (
        <Sheet
          title={`Cobrar ${formatUSD(total)}`}
          sub={
            !effectiveRate
              ? "Sin tasa BCV: solo se puede cobrar en dólares."
              : `Equivale a ${formatVES(totalBs)} · tasa ${formatVES(effectiveRate)}`
          }
          onClose={() => setPay(null)}
        >
          {total > 0 ? (
            <>
              <p className="mb-1.5 text-sm font-semibold text-wears-espresso/70">Método de pago</p>
              <div className="flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((m) => (
                  <Chip
                    key={m.key}
                    active={pay.met === m.key}
                    disabled={m.currency === "VES" && !effectiveRate}
                    onClick={() => selectPayMethod(m.key)}
                    sub={m.currency === "VES" ? "Bolívares" : "Dólares"}
                  >
                    {m.label}
                  </Chip>
                ))}
              </div>
              {pay.met && (
                <>
                  <label className="mb-1 mt-3 block text-sm font-semibold text-wears-espresso/70">
                    Monto recibido en {PAYMENT_METHOD_BY_KEY[pay.met].currency === "VES" ? "bolívares" : "dólares"}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={pay.amountInput}
                    onChange={(e) => setPay({ ...pay, amountInput: e.target.value })}
                    className="w-full rounded-xl border border-wears-tan/40 px-3 py-2.5 text-lg"
                  />
                  {PAYMENT_METHOD_BY_KEY[pay.met].requiresReference && (
                    <>
                      <label className="mb-1 mt-3 block text-sm font-semibold text-wears-espresso/70">
                        Referencia
                      </label>
                      <input
                        type="text"
                        value={pay.referenceInput}
                        onChange={(e) => setPay({ ...pay, referenceInput: e.target.value })}
                        placeholder="Últimos dígitos de la operación"
                        className="w-full rounded-xl border border-wears-tan/40 px-3 py-2.5 text-base"
                      />
                    </>
                  )}
                  <button
                    type="button"
                    onClick={addPayment}
                    className="mt-2.5 min-h-[44px] w-full rounded-xl border-2 border-wears-tan/40 font-semibold"
                  >
                    Agregar pago
                  </button>
                </>
              )}
            </>
          ) : (
            <p className="text-sm text-wears-espresso/60">Venta sin costo (promoción). Solo confirma.</p>
          )}

          {pay.list.length > 0 && (
            <ul className="mt-3 divide-y divide-wears-tan/20 text-sm">
              {pay.list.map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-2">
                  <span>
                    {PAYMENT_METHOD_BY_KEY[p.method].label}
                    {p.reference && ` · Ref. ${p.reference}`}
                  </span>
                  <span className="flex items-center gap-2">
                    <b>{formatMoney(p.amount, PAYMENT_METHOD_BY_KEY[p.method].currency)}</b>
                    <button type="button" onClick={() => removePayment(i)} className="text-red-600 underline">
                      Quitar
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 grid grid-cols-2 gap-y-1 text-base">
            <span>Pagado</span>
            <b className="text-right">{formatUSD(payPaid)}</b>
            <span>Falta</span>
            <b className="text-right text-xl">
              {formatUSD(payFalta)}
              {payFalta > 0 && effectiveRate ? ` · ${formatVES(round2(payFalta * effectiveRate))}` : ""}
            </b>
            {paySobra > 0 && (
              <>
                <span>Vuelto</span>
                <b className="text-right text-xl text-emerald-600">
                  {formatUSD(paySobra)}
                  {effectiveRate ? ` · ${formatVES(round2(paySobra * effectiveRate))}` : ""}
                </b>
              </>
            )}
          </div>

          {paySobra > 0 && (
            <>
              <p className="mb-1.5 mt-3 text-sm font-semibold text-wears-espresso/70">Entregar vuelto en</p>
              <div className="flex gap-2">
                <Chip active={pay.changeCurrency !== "VES"} onClick={() => setPay({ ...pay, changeCurrency: "USD" })}>
                  Dólares
                </Chip>
                <Chip
                  active={pay.changeCurrency === "VES"}
                  disabled={!effectiveRate}
                  onClick={() => setPay({ ...pay, changeCurrency: "VES" })}
                >
                  Bolívares
                </Chip>
              </div>
            </>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPay(null)}
              className="min-h-[44px] rounded-xl border-2 border-wears-tan/40 px-4 font-semibold"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={confirmSale}
              disabled={payFalta > 0.01 || saving}
              className="min-h-[56px] flex-1 rounded-2xl bg-wears-gold px-5 font-bold text-wears-black disabled:opacity-40"
            >
              {saving ? "Guardando..." : "Confirmar venta"}
            </button>
          </div>
          {pay.err && <p className="mt-2 font-semibold text-red-600">{pay.err}</p>}
        </Sheet>
      )}

      {receipt && (
        <Sheet title="Venta guardada" sub={`${formatUSD(receipt.total)} cobrados por ${receipt.cashierName}.`} onClose={() => setReceipt(null)}>
          {receipt.change && (
            <p className="text-2xl font-bold">
              Vuelto: {formatMoney(receipt.change.amount, receipt.change.currency)}
            </p>
          )}
          {receipt.seals > 0 && (
            <p className="text-lg">
              Sella <b>{receipt.seals}</b> {receipt.seals === 1 ? "círculo" : "círculos"} en el Soporte Wears del
              cliente.
            </p>
          )}
          <div className="mt-4">
            <CrewBox saleRef={receipt.saleRef} total={receipt.total} />
          </div>
          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="min-h-[56px] flex-1 rounded-2xl bg-wears-gold px-5 font-bold text-wears-black"
            >
              Nueva venta
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function TicketPanel({
  cart,
  total,
  totalBs,
  effectiveRate,
  onQty,
  onClear,
  onPay,
}: {
  cart: LocalCartLine[];
  total: number;
  totalBs: number;
  effectiveRate: number | null;
  onQty: (key: string, delta: number) => void;
  onClear: () => void;
  onPay: () => void;
}) {
  return (
    <>
      <h2 className="mb-2 text-xl font-extrabold text-wears-black">Ticket</h2>
      <ul className="max-h-[46vh] overflow-auto">
        {cart.length === 0 && (
          <li className="py-4 text-sm text-wears-espresso/50">Toca un producto del menú para agregarlo.</li>
        )}
        {cart.map((l) => (
          <li key={l.key} className="border-b border-wears-tan/20 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-wears-black">{l.name}</p>
                <p className="text-xs text-wears-espresso/60">{lineDesc(l)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <b>{l.unitPrice ? formatUSD(l.unitPrice * l.quantity) : "Gratis"}</b>
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onQty(l.key, -1)}
                    className="h-7 w-7 rounded-lg border border-wears-tan/40 text-sm font-bold"
                  >
                    −
                  </button>
                  <b className="w-5 text-center text-sm">{l.quantity}</b>
                  <button
                    type="button"
                    onClick={() => onQty(l.key, 1)}
                    className="h-7 w-7 rounded-lg border border-wears-tan/40 text-sm font-bold"
                  >
                    +
                  </button>
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-baseline justify-between border-t border-wears-tan/20 pt-3">
        <span className="text-wears-espresso/60">Total</span>
        <b className="text-4xl font-extrabold">{formatUSD(total)}</b>
      </div>
      <p className="text-right text-sm text-wears-espresso/60">
        {effectiveRate ? formatVES(totalBs) : "Anota la tasa BCV para ver el total en Bs"}
      </p>
      <button
        type="button"
        onClick={onPay}
        disabled={!cart.length}
        className="mt-3 min-h-[56px] w-full rounded-2xl bg-wears-gold px-5 font-bold text-wears-black disabled:opacity-40"
      >
        Cobrar
      </button>
      <button
        type="button"
        onClick={onClear}
        disabled={!cart.length}
        className="mt-2 min-h-[44px] w-full rounded-xl border-2 border-wears-tan/40 font-semibold disabled:opacity-40"
      >
        Vaciar ticket
      </button>
    </>
  );
}
