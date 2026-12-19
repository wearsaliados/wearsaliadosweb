// Catálogo, precios y fórmulas de la caja de granizados — todo en un solo
// lugar para poder cambiarlo fácil. Este archivo se usa tanto en el
// navegador (armar el ticket) como en el servidor (recalcular y validar
// antes de guardar), así que no debe importar nada de Prisma ni de
// "server-only".

export type GranizadoCategoryStr = "SABOR" | "FIRMA" | "ESPECIAL" | "AFTER" | "PROMO" | "BEBIDA";

export type SizeOption = { key: string; name: string; oz: number; price: number };

export const SIZES: SizeOption[] = [
  { key: "g", name: "Grumete", oz: 5, price: 0.99 },
  { key: "m", name: "Marinero", oz: 12, price: 1.99 },
  { key: "c", name: "Capitán", oz: 16, price: 2.99 },
];

export const AFTER_SIZES: SizeOption[] = [
  { key: "a12", name: "12 oz", oz: 12, price: 3.99 },
  { key: "a16", name: "16 oz", oz: 16, price: 4.99 },
];

export const SABORES = ["Fresa", "Parchita", "Tamarindo", "Cocada", "Café frappé"];

export type ToppingGroup = { group: string; price: number; items: string[] };

export const TOPPING_GROUPS: ToppingGroup[] = [
  { group: "Básicos", price: 0.5, items: ["Chamoy", "Tajín", "Leche condensada"] },
  { group: "Frutas", price: 0.75, items: ["Fresa", "Uva", "Mango", "Arándanos", "Coco", "Piña"] },
  { group: "Premium", price: 1, items: ["Perlas explosivas", "Crema chantilly"] },
];

export const TOPPING_PRICE: Record<string, number> = {};
for (const g of TOPPING_GROUPS) for (const item of g.items) TOPPING_PRICE[item] = g.price;

export type ProductKind = "size" | "firma" | "fixed" | "after" | "gratis" | "canje";

export type MenuItem = {
  id: string;
  category: GranizadoCategoryStr;
  name: string;
  description: string;
  kind: ProductKind;
  sabor?: string;
  fixedPrice?: number;
  fixedOz?: number;
};

export type MenuCategoryDef = {
  id: GranizadoCategoryStr;
  label: string;
  note: string;
  night?: boolean;
  promo?: boolean;
  items: MenuItem[];
};

export const MENU: MenuCategoryDef[] = [
  {
    id: "SABOR",
    label: "Granizados",
    note: "Elige tamaño",
    items: SABORES.map((s) => ({
      id: "s-" + s,
      category: "SABOR",
      name: s,
      description: "Desde $0,99",
      kind: "size",
      sabor: s,
    })),
  },
  {
    id: "FIRMA",
    label: "Firmas de la casa",
    note: "+$1 al precio del tamaño",
    items: [
      {
        id: "f-nau",
        category: "FIRMA",
        name: "Náutico",
        description: "Parchita y mango, borde de chamoy y tajín",
        kind: "firma",
      },
      {
        id: "f-cal",
        category: "FIRMA",
        name: "Cala",
        description: "Fresa y cocada con leche condensada",
        kind: "firma",
      },
      {
        id: "f-clu",
        category: "FIRMA",
        name: "Club",
        description: "Tamarindo y fresa con uva y arándanos",
        kind: "firma",
      },
      {
        id: "f-bar",
        category: "FIRMA",
        name: "Barco Wears",
        description: "Cocada y parchita con piña y coco rallado",
        kind: "firma",
      },
    ],
  },
  {
    id: "ESPECIAL",
    label: "Especiales",
    note: "16 oz · $3,99",
    items: [
      {
        id: "e-caf",
        category: "ESPECIAL",
        name: "Café Wears",
        description: "Café frappé, crema chantilly y leche condensada",
        kind: "fixed",
        fixedPrice: 3.99,
        fixedOz: 16,
      },
      {
        id: "e-mar",
        category: "ESPECIAL",
        name: "Margarita de parchita",
        description: "Borde de tajín (sin alcohol)",
        kind: "fixed",
        fixedPrice: 3.99,
        fixedOz: 16,
      },
    ],
  },
  {
    id: "AFTER",
    label: "Carta After",
    note: "12 oz $3,99 · 16 oz $4,99 · solo mayores de 18",
    night: true,
    items: [
      { id: "a-coc", category: "AFTER", name: "Coco Loco", description: "Cocada con ron", kind: "after" },
      {
        id: "a-mar",
        category: "AFTER",
        name: "Margarita de parchita",
        description: "Tequila y parchita, borde de tajín",
        kind: "after",
      },
      {
        id: "a-tam",
        category: "AFTER",
        name: "Tamarindo Bravo",
        description: "Tamarindo con vodka, chamoy y tajín",
        kind: "after",
      },
      {
        id: "a-car",
        category: "AFTER",
        name: "Carajillo Wears",
        description: "Café frappé con whisky",
        kind: "after",
      },
      {
        id: "a-san",
        category: "AFTER",
        name: "Sangría Caroreña",
        description: "Con fresa, uva, mango, arándanos y piña",
        kind: "after",
      },
    ],
  },
  {
    id: "PROMO",
    label: "Promociones",
    note: "Sin costo",
    promo: true,
    items: [
      {
        id: "p-gru",
        category: "PROMO",
        name: "Granizado de regalo",
        description: "Grumete, Marinero o Capitán — con o sin alcohol — gratis por comprar un producto Wears",
        kind: "gratis",
      },
      {
        id: "p-sop",
        category: "PROMO",
        name: "Canje Soporte Wears",
        description: "6 sellos del Soporte Wears = 1 granizado gratis (con o sin alcohol)",
        kind: "canje",
      },
    ],
  },
];

export const MENU_ITEM_BY_ID: Record<string, MenuItem> = {};
for (const cat of MENU) for (const item of cat.items) MENU_ITEM_BY_ID[item.id] = item;

/** Nombres de los cócteles de la Carta After — los sabores válidos cuando un regalo o canje se da "con alcohol". */
export const AFTER_SABORES: string[] = MENU.find((c) => c.id === "AFTER")!.items.map((i) => i.name);

export type PaymentMethodCode =
  | "EFECTIVO_USD"
  | "EFECTIVO_VES"
  | "PAGO_MOVIL"
  | "PUNTO_VENTA"
  | "ZELLE"
  | "USDT"
  | "BANESCO_PANAMA";

export type PaymentMethodDef = {
  key: PaymentMethodCode;
  label: string;
  currency: "USD" | "VES";
  requiresReference: boolean;
};

export const PAYMENT_METHODS: PaymentMethodDef[] = [
  { key: "EFECTIVO_USD", label: "Efectivo $", currency: "USD", requiresReference: false },
  { key: "EFECTIVO_VES", label: "Bolívares", currency: "VES", requiresReference: false },
  { key: "PAGO_MOVIL", label: "Pago móvil", currency: "VES", requiresReference: true },
  { key: "PUNTO_VENTA", label: "Punto de venta", currency: "VES", requiresReference: false },
  { key: "ZELLE", label: "Zelle", currency: "USD", requiresReference: true },
  { key: "USDT", label: "USDT", currency: "USD", requiresReference: true },
  { key: "BANESCO_PANAMA", label: "Banesco Panamá", currency: "USD", requiresReference: true },
];

export const PAYMENT_METHOD_BY_KEY = Object.fromEntries(
  PAYMENT_METHODS.map((m) => [m.key, m])
) as Record<PaymentMethodCode, PaymentMethodDef>;

/** Redondeo a 2 decimales, siempre. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Pase libre: ordena los toppings elegidos de mayor a menor precio y los
 * toma en grupos de 3; cada grupo completo cuesta min($1,50, suma del
 * grupo). Los que sobran (1 o 2) se cobran a su precio normal.
 */
export function toppingsCost(toppings: string[]): number {
  const prices = toppings.map((t) => TOPPING_PRICE[t] ?? 0).sort((a, b) => b - a);
  let cost = 0;
  for (let i = 0; i < prices.length; i += 3) {
    const chunk = prices.slice(i, i + 3);
    const sum = chunk.reduce((a, b) => a + b, 0);
    cost += chunk.length === 3 ? Math.min(1.5, sum) : sum;
  }
  return round2(cost);
}

/** Precio base del producto (sin toppings): sabor = tamaño, firma = tamaño + 1, especial/after fijo, promos $0. */
export function basePrice(item: MenuItem, size: SizeOption | null): number {
  if (item.kind === "size") return size?.price ?? 0;
  if (item.kind === "firma") return round2((size?.price ?? 0) + 1);
  if (item.kind === "fixed") return item.fixedPrice ?? 0;
  if (item.kind === "after") return size?.price ?? 0;
  return 0;
}

export function unitPriceFor(item: MenuItem, size: SizeOption | null, toppings: string[]): number {
  return round2(basePrice(item, size) + toppingsCost(toppings));
}

/**
 * `hasAlcohol` solo importa para "gratis"/"canje": cuando el regalo o canje
 * es con alcohol, en realidad se sirve un cóctel de la Carta After, que
 * solo viene en sus dos tamaños (12/16 oz), no en Grumete/Marinero/Capitán.
 */
export function sizesFor(item: MenuItem, hasAlcohol?: boolean): SizeOption[] | null {
  if (item.kind === "after") return AFTER_SIZES;
  if (item.kind === "gratis" || item.kind === "canje") return hasAlcohol ? AFTER_SIZES : SIZES;
  if (item.kind === "size" || item.kind === "firma") return SIZES;
  return null;
}

export function findSize(sizeKey: string): SizeOption | null {
  return SIZES.find((s) => s.key === sizeKey) ?? AFTER_SIZES.find((s) => s.key === sizeKey) ?? null;
}

/** Recalcula el precio unitario autoritativo a partir del catálogo (nunca se confía en el precio que manda el navegador). */
export function recomputeUnitPrice(productId: string, sizeKey: string, toppings: string[]): number | null {
  const item = MENU_ITEM_BY_ID[productId];
  if (!item) return null;
  const size = sizeKey ? findSize(sizeKey) : null;
  return unitPriceFor(item, size, toppings);
}

/** Formato de número venezolano para esta caja: "$1.234,56" y "Bs 1.234,56". */
export function formatUSD(n: number): string {
  return "$" + round2(n).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function formatVES(n: number): string {
  return "Bs " + round2(n).toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
export function formatMoney(n: number, currency: "USD" | "VES"): string {
  return currency === "VES" ? formatVES(n) : formatUSD(n);
}

export type CartLine = {
  key: string;
  productId: string;
  category: GranizadoCategoryStr;
  name: string;
  sabor: string;
  sizeLabel: string;
  oz: number;
  toppings: string[];
  quantity: number;
  unitPrice: number;
  reference: string;
};

export function cartTotal(cart: { unitPrice: number; quantity: number }[]): number {
  return round2(cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
}

export type PaymentEntry = {
  method: PaymentMethodCode;
  amount: number;
  amountUSD: number;
  reference: string;
};

/** Cuenta de botellas/granizados pagados (no promos) para la nota de sellos. */
export function sealsCount(cart: { category: GranizadoCategoryStr; quantity: number }[]): number {
  return cart
    .filter((l) => l.category !== "PROMO" && l.category !== "BEBIDA")
    .reduce((s, l) => s + l.quantity, 0);
}
