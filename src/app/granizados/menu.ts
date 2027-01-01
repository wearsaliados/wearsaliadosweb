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

export const SABORES = ["Parchita", "Fresa", "Piña colada", "Tamarindo", "Café Wears", "Toddy"];

/** Descripción de cada sabor, como aparece en la carta TV. "Toddy" es el sabor de temporada actual — para cambiarlo, edita SABORES, esta lista y SABOR_EXTRA en este mismo archivo. */
const SABOR_DESCRIPTIONS: Record<string, string> = {
  Parchita: "Granizado de parchita, mango y borde de chamoy con tajín",
  Fresa: "Granizado de fresa, fresa, sirope de fresa y leche condensada",
  "Piña colada": "Granizado de piña colada, piña y coco rallado",
  Tamarindo: "Granizado de tamarindo, limón y borde de chamoy con tajín",
  "Café Wears": "Granizado de café, crema chantilly y leche condensada",
  Toddy: "Sabor de temporada · Oreo triturado · +$1",
};

/** Recargo del sabor de temporada (Toddy) sobre el precio del tamaño — se cobra también si se elige como sabor de un regalo o canje. */
const SABOR_EXTRA: Record<string, number> = { Toddy: 1 };
export function saborExtra(sabor: string): number {
  return SABOR_EXTRA[sabor] ?? 0;
}

export const TOPPING_PRICE_FLAT = 0.5;

export const TOPPINGS: string[] = [
  "Chamoy",
  "Tajín",
  "Leche condensada",
  "Sirope de fresa",
  "Fresa",
  "Uva",
  "Mango",
  "Arándanos",
  "Piña",
  "Coco rallado",
  "Oreo triturado",
  "Perlas explosivas",
  "Crema chantilly",
];

export const TOPPING_PRICE: Record<string, number> = Object.fromEntries(
  TOPPINGS.map((t) => [t, TOPPING_PRICE_FLAT])
);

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
  /** Solo "after": marcas de licor que debe elegir el cajero (sirve para controlar el inventario de botellas). */
  liquorOptions?: string[];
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
      description: SABOR_DESCRIPTIONS[s] ?? "Desde $0,99",
      kind: "size",
      sabor: s,
    })),
  },
  {
    id: "AFTER",
    label: "Carta After",
    note: "12 oz $3,99 · 16 oz $4,99 · solo mayores de 18",
    night: true,
    items: [
      {
        id: "a-san",
        category: "AFTER",
        name: "Sangría Wears",
        description: "Granizado de Sangría Caroreña con uvas y arándanos",
        kind: "after",
      },
      {
        id: "a-pin",
        category: "AFTER",
        name: "Piña Pirata",
        description: "Granizado de piña colada con ron",
        kind: "after",
        liquorOptions: ["Ron Cacique", "Ron Santa Teresa"],
      },
      {
        id: "a-tro",
        category: "AFTER",
        name: "Margarita Tropical",
        description: "Granizado de parchita con tequila José Cuervo, borde de chamoy y tajín",
        kind: "after",
      },
      {
        id: "a-tam",
        category: "AFTER",
        name: "Tamarindo Bravo",
        description: "Granizado de tamarindo con vodka Smirnoff, borde de chamoy y tajín",
        kind: "after",
      },
      {
        id: "a-car",
        category: "AFTER",
        name: "Carajillo VIP",
        description: "Granizado de café con whisky",
        kind: "after",
        liquorOptions: ["Whisky Old Parr", "Whisky Buchanan's"],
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

/** Cada topping se cobra simple a $0,50, sin descuentos. */
export function toppingsCost(toppings: string[]): number {
  return round2(toppings.reduce((s, t) => s + (TOPPING_PRICE[t] ?? 0), 0));
}

/**
 * Precio base del producto (sin toppings): sabor = tamaño + recargo de
 * temporada si el sabor es Toddy, firma = tamaño + 1, especial/after fijo.
 * Los regalos/canjes (gratis/canje) son $0 salvo que el sabor elegido tenga
 * recargo de temporada (`chosenSabor`), que sí se cobra.
 */
export function basePrice(
  item: MenuItem,
  size: SizeOption | null,
  chosenSabor?: string
): number {
  if (item.kind === "size") return round2((size?.price ?? 0) + saborExtra(item.sabor ?? ""));
  if (item.kind === "firma") return round2((size?.price ?? 0) + 1);
  if (item.kind === "fixed") return item.fixedPrice ?? 0;
  if (item.kind === "after") return size?.price ?? 0;
  if (item.kind === "gratis" || item.kind === "canje") return saborExtra(chosenSabor ?? "");
  return 0;
}

export function unitPriceFor(
  item: MenuItem,
  size: SizeOption | null,
  toppings: string[],
  chosenSabor?: string
): number {
  return round2(basePrice(item, size, chosenSabor) + toppingsCost(toppings));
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
export function recomputeUnitPrice(
  productId: string,
  sizeKey: string,
  toppings: string[],
  chosenSabor?: string
): number | null {
  const item = MENU_ITEM_BY_ID[productId];
  if (!item) return null;
  const size = sizeKey ? findSize(sizeKey) : null;
  return unitPriceFor(item, size, toppings, chosenSabor);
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
