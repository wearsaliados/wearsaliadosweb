"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import DeleteExpenseButton from "./delete-expense-button";

export type GranizadoExpenseHistoryRow = {
  id: string;
  dateLabel: string;
  cashierName: string;
  typeLabel: string;
  description: string;
  methodLabel: string;
  amountLabel: string;
  vesLabel: string | null;
  receiptUrl: string | null;
  canDelete: boolean;
};

export default function ExpenseHistory({ expenses }: { expenses: GranizadoExpenseHistoryRow[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const filtered = q
    ? expenses.filter((e) =>
        [e.description, e.typeLabel, e.methodLabel, e.cashierName, e.dateLabel].some((f) =>
          f.toLowerCase().includes(q)
        )
      )
    : expenses;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-wears-espresso/40" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por descripción, tipo, método o cajero (ej.: nómina, hielo, Zelle)..."
          className="w-full rounded-lg border border-wears-tan/30 py-2 pl-9 pr-3 text-sm"
        />
      </div>

      {expenses.length === 0 ? (
        <p className="text-sm text-wears-espresso/50">Aún no se han registrado gastos ni inversiones.</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-wears-espresso/50">Sin resultados para &quot;{query}&quot;.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-wears-tan/20 text-left text-wears-espresso/60">
                <th className="py-2 pr-4">Fecha</th>
                <th className="py-2 pr-4">Cajero</th>
                <th className="py-2 pr-4">Tipo</th>
                <th className="py-2 pr-4">Descripción</th>
                <th className="py-2 pr-4">Método</th>
                <th className="py-2 pr-4">Monto</th>
                <th className="py-2 pr-4">Factura</th>
                <th className="py-2 pr-4" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id} className="border-b border-wears-tan/10">
                  <td className="py-2 pr-4 text-wears-espresso/70">{e.dateLabel}</td>
                  <td className="py-2 pr-4 text-wears-espresso/70">{e.cashierName}</td>
                  <td className="py-2 pr-4">{e.typeLabel}</td>
                  <td className="py-2 pr-4">{e.description}</td>
                  <td className="py-2 pr-4 text-wears-espresso/70">{e.methodLabel}</td>
                  <td className="py-2 pr-4 text-red-600">
                    -{e.amountLabel}
                    {e.vesLabel && <div className="text-xs text-wears-espresso/50">-{e.vesLabel}</div>}
                  </td>
                  <td className="py-2 pr-4">
                    {e.receiptUrl ? (
                      <a
                        href={e.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-wears-gold hover:underline"
                      >
                        Ver
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-2 pr-4">{e.canDelete && <DeleteExpenseButton expenseId={e.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
