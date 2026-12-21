import { formatMoney } from "./menu";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type GranizadoClosingEmailMethodRow = {
  label: string;
  currency: "USD" | "VES";
  expected: number;
  counted: number | null;
  diff: number | null;
};

export type GranizadoClosingEmailExpenseRow = {
  type: "GASTO" | "INVERSION";
  description: string;
  amountUSD: number;
  methodLabel: string;
};

export type GranizadoClosingEmailData = {
  cashierLabel: string;
  closedAtLabel: string;
  saleCount: number;
  totalUSD: number;
  balances: boolean;
  methodRows: GranizadoClosingEmailMethodRow[];
  expenses: GranizadoClosingEmailExpenseRow[];
  notes: string | null;
};

const NAVY = "#0a1830";
const GOLD = "#c9a24a";
const CREAM = "#f2e9da";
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

export function buildGranizadoClosingEmailHtml(data: GranizadoClosingEmailData): string {
  const stats = [
    statCard("Ventas incluidas", String(data.saleCount), NAVY),
    statCard("Total vendido", formatMoney(data.totalUSD, "USD"), GREEN),
    statCard("¿Cuadra la caja?", data.balances ? "Sí" : "No", data.balances ? GREEN : RED),
  ].join("");

  const methodRowsHtml = data.methodRows
    .map((m) => {
      const diffLabel =
        m.counted === null
          ? `<span style="color:${MUTED_LIGHT};">Sin contar</span>`
          : m.diff === 0
            ? `<span style="color:${GREEN};font-weight:600;">Cuadra</span>`
            : `<span style="color:${RED};font-weight:600;">${m.diff! > 0 ? "Sobra " : "Falta "}${formatMoney(Math.abs(m.diff!), m.currency)}</span>`;
      return `
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:2px 10px;border-bottom:1px solid ${BORDER};padding:9px 0;">
        <span style="flex:1 1 100%;font-weight:600;color:${NAVY};">${escapeHtml(m.label)}</span>
        <span style="color:${NAVY};">
          Esperado ${formatMoney(m.expected, m.currency)} · Contado ${m.counted === null ? "—" : formatMoney(m.counted, m.currency)}
        </span>
        <span style="width:100%;text-align:right;font-size:12px;">${diffLabel}</span>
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
        <div style="font-weight:600;color:${RED};white-space:nowrap;">-${formatMoney(e.amountUSD, "USD")}</div>
      </div>`;
        })
        .join("")
    : "";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Cierre de caja — Granizados</title>
</head>
<body style="margin:0;padding:20px;background:${CREAM};font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 16px rgba(10,24,48,0.12);">
    <div style="background:${NAVY};color:${CREAM};padding:24px 24px 20px;">
      <div style="font-size:11px;letter-spacing:4px;text-transform:uppercase;color:${GOLD};">Club Wears</div>
      <div style="font-size:20px;font-weight:700;margin-top:6px;color:#ffffff;">Cierre de caja — Granizados</div>
      <div style="font-size:13px;color:#cdd7e8;margin-top:4px;">
        ${escapeHtml(data.cashierLabel)} · ${escapeHtml(data.closedAtLabel)}
      </div>
    </div>

    <div style="padding:18px 20px 4px;">
      <div style="display:flex;flex-wrap:wrap;gap:8px;">${stats}</div>
    </div>

    <div style="padding:8px 24px 20px;">
      <h2 style="font-size:14px;font-weight:700;color:${NAVY};margin:16px 0 6px;">Esperado vs. contado</h2>
      ${methodRowsHtml}

      ${
        data.expenses.length
          ? `<h2 style="font-size:14px;font-weight:700;color:${NAVY};margin:20px 0 6px;">Gastos e inversiones del día (${data.expenses.length})</h2>${expenseRowsHtml}`
          : ""
      }

      ${
        data.notes
          ? `<h2 style="font-size:14px;font-weight:700;color:${NAVY};margin:20px 0 6px;">Notas</h2>
             <p style="font-size:13px;color:${NAVY};background:${CREAM};border-radius:10px;padding:10px 12px;margin:0;">${escapeHtml(data.notes)}</p>`
          : ""
      }

      <div style="text-align:center;font-size:11px;color:${MUTED_LIGHT};margin-top:20px;">
        Reporte generado automáticamente por Wears Inventario.
      </div>
    </div>
  </div>
</body>
</html>`;
}
