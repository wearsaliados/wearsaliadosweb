"use client";

import { useRouter } from "next/navigation";

export default function CashierFilter({
  value,
  options,
}: {
  value: string;
  options: { id: string; name: string }[];
}) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-wears-espresso/70">
      Cajero
      <select
        value={value}
        onChange={(e) => router.push(`/granizados/cierre?cajero=${encodeURIComponent(e.target.value)}`)}
        className="min-h-[44px] rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
      >
        <option value="todos">Todos</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}
