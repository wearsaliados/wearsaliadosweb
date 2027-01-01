"use client";

export type CsvRow = (string | number)[];

export default function CsvButton({ header, rows, dia }: { header: string[]; rows: CsvRow[]; dia: string }) {
  function download() {
    const quote = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [header, ...rows].map((r) => r.map(quote).join(";"));
    const csv = "\ufeff" + lines.join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ventas-granizados-${dia}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={!rows.length}
      className="min-h-[44px] rounded-xl border-2 border-wears-tan/40 px-4 text-sm font-semibold disabled:opacity-40"
    >
      Descargar ventas (CSV)
    </button>
  );
}
