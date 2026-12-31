import { formatUSD, formatVES } from "@/lib/inventory";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type ClosingEmailMethodRow = {
  label: string;
  total: number;
  totalVES: number;
  count: number;
  byBolivarType?: { label: string; total: number; totalVES: number; count: number }[];
  expenses: number;
  expensesVES: number;
  net: number;
  /** Solo Cashea: lo que además queda financiando Cashea (no es dinero de esta caja). */
  casheaFinanced?: number;
};

export type ClosingEmailExpenseRow = {
  type: "GASTO" | "INVERSION";
  description: string;
  amountUSD: number;
  methodLabel: string;
};

export type ClosingEmailDetailRow = {
  /** Uno o varios productos del mismo cobro, ya unidos en un solo texto (p. ej. "A x1, B x2"). */
  productSummary: string;
  total: number;
  paymentLabel: string;
  locationName: string;
  isOnlineSale: boolean;
};

export type ClosingEmailData = {
  cashierName: string;
  closedAtLabel: string;
  saleCount: number;
  totalUSD: number;
  methodRows: ClosingEmailMethodRow[];
  commissionTotal: number;
  expenseTotal: number;
  expenses: ClosingEmailExpenseRow[];
  details: ClosingEmailDetailRow[];
  /** Lo que Cashea nos debe en total (histórico, no solo de este cierre). */
  casheaPendingTotal?: number;
  /** Punto de venta / pago móvil combinados de todos los métodos (Bolívares + Cashea). */
  bolivarTypeTotals?: { label: string; total: number; totalVES: number; count: number }[];
};

const NAVY = "#0a1830";
const GOLD = "#c9a24a";
const CREAM = "#f2e9da";
const MUTED = "#6b5f52";
const MUTED_LIGHT = "#8a7f70";
const GREEN = "#1a7a4c";
const RED = "#c0392b";
const BORDER = "#e7ddc9";

function statCard(label: string, value: string, color: string) {
  return `
    <div style="flex:1 1 45%;min-width:130px;background:#ffffff;border:1px solid ${BORDER};border-radius:12px;padding:14px 16px;box-sizing:border-box;">
      <div style="font-size:11px;letter-spacing:0.5px;text-transform:uppercase;color:${MUTED_LIGHT};">${escapeHtml(label)}</div>
      <div style="font-size:22px;font-weight:700;color:${color};margin-top:4px;">${value}</div>
    </div>`;
}

export function buildClosingEmailHtml(data: ClosingEmailData): string {
  const stats = [
    statCard("Ventas incluidas", String(data.saleCount), NAVY),
    statCard("Total vendido", formatUSD(data.totalUSD), GREEN),
    statCard("Comisión de esta caja", formatUSD(data.commissionTotal), NAVY),
    ...(data.expenseTotal > 0
      ? [statCard("Gastos / inversiones", "-" + formatUSD(data.expenseTotal), RED)]
      : []),
  ].join("");

  const methodRowsHtml = data.methodRows
    .map((m) => {
      const subRows = (m.byBolivarType ?? [])
        .map(
          (sv) => `
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:2px 10px;padding:4px 0 4px 16px;font-size:12px;color:${MUTED};">
          <span>· ${escapeHtml(sv.label)} (${sv.count} pago${sv.count === 1 ? "" : "s"})</span>
          <span>${formatUSD(sv.total)}${sv.totalVES > 0 ? ` · ${formatVES(sv.totalVES)}` : ""}</span>
        </div>`
        )
        .join("");
      const expenseRow =
        m.expenses > 0
          ? `
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:2px 10px;padding:4px 0 4px 16px;font-size:12px;color:${RED};">
          <span>Gastos/inversiones</span>
          <span>-${formatUSD(m.expenses)}${m.expensesVES > 0 ? ` · -${formatVES(m.expensesVES)}` : ""}</span>
        </div>
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:2px 10px;padding:4px 0 4px 16px;font-size:12px;font-weight:700;color:${NAVY};">
          <span>Neto</span>
          <span>${formatUSD(m.net)}</span>
        </div>`
          : "";
      const casheaRow =
        m.casheaFinanced && m.casheaFinanced > 0
          ? `
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:2px 10px;padding:4px 0 4px 16px;font-size:12px;color:#b7791f;">
          <span>Financiado por Cashea (no es dinero de esta caja)</span>
          <span>${formatUSD(m.casheaFinanced)}</span>
        </div>`
          : "";
      return `
      <div style="border-bottom:1px solid ${BORDER};padding:10px 0;">
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;">
          <span style="font-weight:600;color:${NAVY};">${escapeHtml(m.label)}</span>
          <span style="font-weight:700;color:${NAVY};">
            ${formatUSD(m.total)}${m.totalVES > 0 ? ` <span style="font-weight:400;color:${MUTED_LIGHT};font-size:12px;">· ${formatVES(m.totalVES)}</span>` : ""}
          </span>
        </div>
        <div style="font-size:11px;color:${MUTED_LIGHT};">${m.count} pago${m.count === 1 ? "" : "s"}</div>
        ${subRows}
        ${expenseRow}
        ${casheaRow}
      </div>`;
    })
    .join("");

  const expenseRowsHtml = data.expenses.length
    ? data.expenses
        .map((e) => {
          const badgeColor = e.type === "GASTO" ? "#b7791f" : "#2563a8";
          const badgeBg = e.type === "GASTO" ? "#fdf0da" : "#e4eefa";
          return `
      <div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid ${BORDER};padding:9px 0;">
        <div>
          <span style="display:inline-block;background:${badgeBg};color:${badgeColor};font-size:11px;font-weight:600;border-radius:999px;padding:2px 9px;margin-right:6px;">
            ${e.type === "GASTO" ? "Gasto" : "Inversión"}
          </span>
          <span style="font-size:13px;color:${NAVY};">${escapeHtml(e.description)}</span>
          <div style="font-size:11px;color:${MUTED_LIGHT};margin-top:2px;">${escapeHtml(e.methodLabel)}</div>
        </div>
        <div style="font-weight:600;color:${RED};white-space:nowrap;">-${formatUSD(e.amountUSD)}</div>
      </div>`;
        })
        .join("")
    : "";

  const detailRowsHtml = data.details
    .map(
      (d, i) => `
      <div style="display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid ${BORDER};padding:8px 0;">
        <div style="font-size:13px;color:${NAVY};">
          <span style="color:${MUTED_LIGHT};">${i + 1}.</span> ${escapeHtml(d.productSummary)}
          ${d.isOnlineSale ? `<span style="display:inline-block;background:#e4eefa;color:#2563a8;font-size:10px;font-weight:600;border-radius:999px;padding:1px 7px;margin-left:5px;">En línea</span>` : ""}
          <div style="font-size:11px;color:${MUTED_LIGHT};">${escapeHtml(d.paymentLabel)} · ${escapeHtml(d.locationName)}</div>
        </div>
        <div style="font-weight:600;color:${GREEN};white-space:nowrap;">${formatUSD(d.total)}</div>
      </div>`
    )
    .join("");

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Cierre de caja</title>
</head>
<body style="margin:0;padding:20px;background:${CREAM};font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 16px rgba(10,24,48,0.12);">
    <div style="background:${NAVY};color:${CREAM};padding:24px 24px 20px;">
      <div style="font-size:11px;letter-spacing:4px;text-transform:uppercase;color:${GOLD};">Wears</div>
      <div style="font-size:20px;font-weight:700;margin-top:6px;color:#ffffff;">Cierre de caja</div>
      <div style="font-size:13px;color:#cdd7e8;margin-top:4px;">
        ${escapeHtml(data.cashierName)} · ${escapeHtml(data.closedAtLabel)}
      </div>
    </div>

    <div style="padding:18px 20px 4px;">
      <div style="display:flex;flex-wrap:wrap;gap:8px;">${stats}</div>
    </div>

    <div style="padding:8px 24px 20px;">
      <h2 style="font-size:14px;font-weight:700;color:${NAVY};margin:16px 0 6px;">Por método de pago</h2>
      ${methodRowsHtml}

      ${
        data.bolivarTypeTotals && data.bolivarTypeTotals.length > 0
          ? `<h2 style="font-size:13px;font-weight:700;color:${NAVY};margin:14px 0 6px;">Punto de venta / pago móvil (todos los métodos)</h2>
            ${data.bolivarTypeTotals
              .map(
                (b) => `
              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;border-bottom:1px solid ${BORDER};padding:8px 0;font-size:13px;">
                <span style="color:${MUTED};">${escapeHtml(b.label)} <span style="color:${MUTED_LIGHT};font-size:11px;">(${b.count} pago${b.count === 1 ? "" : "s"})</span></span>
                <span style="font-weight:700;color:${NAVY};">${formatUSD(b.total)}${b.totalVES > 0 ? ` <span style="font-weight:400;color:${MUTED_LIGHT};font-size:12px;">· ${formatVES(b.totalVES)}</span>` : ""}</span>
              </div>`
              )
              .join("")}`
          : ""
      }

      ${
        data.casheaPendingTotal != null && data.casheaPendingTotal > 0
          ? `<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 10px;background:#fdf0da;border-radius:10px;padding:10px 14px;margin-top:10px;font-size:12px;color:#b7791f;">
              <span>Cashea nos debe en total (histórico)</span>
              <span style="font-weight:700;">${formatUSD(data.casheaPendingTotal)}</span>
            </div>`
          : ""
      }

      ${
        data.expenses.length
          ? `<h2 style="font-size:14px;font-weight:700;color:${NAVY};margin:20px 0 6px;">Gastos e inversiones (${data.expenses.length})</h2>${expenseRowsHtml}`
          : ""
      }

      <h2 style="font-size:14px;font-weight:700;color:${NAVY};margin:20px 0 6px;">Detalle de ventas</h2>
      ${detailRowsHtml || `<p style="font-size:13px;color:${MUTED_LIGHT};">Sin ventas en este cierre.</p>`}

      <div style="text-align:center;font-size:11px;color:${MUTED_LIGHT};margin-top:20px;">
        Reporte generado automáticamente por Wears Inventario.
      </div>
    </div>
  </div>
</body>
</html>`;
}
