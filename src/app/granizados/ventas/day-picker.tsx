"use client";

import { useRouter } from "next/navigation";

export default function DayPicker({ value }: { value: string }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-sm text-wears-espresso/70">
      Día
      <input
        type="date"
        value={value}
        onChange={(e) => {
          if (e.target.value) router.push(`/granizados/ventas?dia=${e.target.value}`);
        }}
        className="min-h-[44px] rounded-lg border border-wears-tan/30 px-3 py-2 text-sm"
      />
    </label>
  );
}
