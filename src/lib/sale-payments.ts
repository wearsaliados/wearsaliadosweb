import "server-only";
import { prisma } from "@/lib/prisma";
import { formatUSD } from "@/lib/inventory";

type Totals = { total: number; count: number; totalVES: number };
export type MethodTotals = Record<
  string,
  Totals & {
    byBolivarType?: Record<string, Totals>;
    /** Solo CASHEA: lo que además queda financiando Cashea (no es dinero de esta caja). */
    casheaFinanced?: number;
  }
>;

const BOLIVAR_TYPE_LABEL: Record<string, string> = {
  PUNTO_DE_VENTA: "Punto de venta",
  PAGO_MOVIL: "Pago móvil",
  EFECTIVO: "Efectivo",
};

type SaleForBreakdown = {
  groupId: string | null;
  paymentMethod: string | null;
  quantity: number;
  unitPrice: number;
};

/**
 * Junta los pagos (posiblemente varios métodos por venta) de un conjunto de
 * ventas, agrupando por "groupId" (un mismo cobro con uno o varios
 * productos). Las ventas sin pagos registrados (anteriores a esta función)
 * se tratan como un solo pago completo con su "paymentMethod" de siempre.
 */
export async function getPaymentBreakdown<T extends SaleForBreakdown>(
  sales: T[],
  labelFor: (method: string) => string
): Promise<{ totalByMethod: MethodTotals; labelByGroupId: Map<string, string> }> {
  const groupIds = [...new Set(sales.map((s) => s.groupId).filter((g): g is string => !!g))];
  const payments = groupIds.length
    ? await prisma.salePayment.findMany({ where: { saleGroupId: { in: groupIds } } })
    : [];

  const paymentsByGroup = new Map<string, typeof payments>();
  for (const p of payments) {
    const list = paymentsByGroup.get(p.saleGroupId) ?? [];
    list.push(p);
    paymentsByGroup.set(p.saleGroupId, list);
  }

  const totalByMethod: MethodTotals = {};
  const labelByGroupId = new Map<string, string>();
  const handledGroups = new Set<string>();

  function addMethod(
    method: string,
    amountUSD: number,
    amountVES: number,
    bolivarType?: string | null,
    casheaFinancedUSD?: number | null
  ) {
    const current = totalByMethod[method] ?? { total: 0, count: 0, totalVES: 0 };
    current.total += amountUSD;
    current.count += 1;
    current.totalVES += amountVES;
    if (casheaFinancedUSD) {
      current.casheaFinanced = (current.casheaFinanced ?? 0) + casheaFinancedUSD;
    }
    if (bolivarType) {
      current.byBolivarType = current.byBolivarType ?? {};
      const sub = current.byBolivarType[bolivarType] ?? { total: 0, count: 0, totalVES: 0 };
      sub.total += amountUSD;
      sub.count += 1;
      sub.totalVES += amountVES;
      current.byBolivarType[bolivarType] = sub;
    }
    totalByMethod[method] = current;
  }

  for (const sale of sales) {
    const groupPayments = sale.groupId ? paymentsByGroup.get(sale.groupId) : undefined;
    if (sale.groupId && groupPayments) {
      if (handledGroups.has(sale.groupId)) continue;
      handledGroups.add(sale.groupId);
      for (const p of groupPayments) {
        addMethod(p.method, p.amountUSD, p.amountVES ?? 0, p.bolivarType, p.casheaFinancedUSD);
      }
      labelByGroupId.set(
        sale.groupId,
        groupPayments
          .map((p) => {
            const base = labelFor(p.method);
            let label = p.bolivarType
              ? `${base} (${BOLIVAR_TYPE_LABEL[p.bolivarType] ?? p.bolivarType})`
              : base;
            if (p.method === "CASHEA") {
              label += ` · Inicial ${formatUSD(p.amountUSD)}`;
            }
            return label;
          })
          .join(" + ")
      );
    } else {
      const method = sale.paymentMethod ?? "EFECTIVO";
      addMethod(method, sale.quantity * sale.unitPrice, 0);
    }
  }

  return { totalByMethod, labelByGroupId };
}

type SaleForDetail = {
  id: string;
  groupId: string | null;
  paymentMethod: string | null;
  quantity: number;
  unitPrice: number;
  isOnlineSale: boolean;
  product: { name: string };
  location: { name: string };
};

export type GroupedSaleDetail = {
  key: string;
  productSummary: string;
  total: number;
  paymentLabel: string;
  locationName: string;
  isOnlineSale: boolean;
};

/**
 * Junta en una sola fila los productos de un mismo cobro (mismo groupId),
 * para que el detalle del cierre muestre un solo método de pago por venta
 * en vez de repetirlo al lado de cada producto.
 */
export function groupSalesForDetail<T extends SaleForDetail>(
  sales: T[],
  labelByGroupId: Map<string, string>,
  labelFor: (method: string) => string
): GroupedSaleDetail[] {
  const order: string[] = [];
  const groups = new Map<string, T[]>();
  for (const s of sales) {
    const key = s.groupId ?? s.id;
    if (!groups.has(key)) {
      groups.set(key, []);
      order.push(key);
    }
    groups.get(key)!.push(s);
  }
  return order.map((key) => {
    const items = groups.get(key)!;
    const first = items[0];
    const paymentLabel =
      (first.groupId && labelByGroupId.get(first.groupId)) ??
      labelFor(first.paymentMethod ?? "EFECTIVO");
    return {
      key,
      productSummary: items.map((it) => `${it.product.name} x${it.quantity}`).join(", "),
      total: items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0),
      paymentLabel,
      locationName: first.location.name,
      isOnlineSale: items.some((it) => it.isOnlineSale),
    };
  });
}
