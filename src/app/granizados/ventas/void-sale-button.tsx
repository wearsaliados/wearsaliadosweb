"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { voidGranizadoSale } from "../actions";

export default function VoidSaleButton({ saleId }: { saleId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-semibold text-red-600 underline"
      >
        Anular
      </button>
    );
  }

  return (
    <div className="flex min-w-[10rem] flex-col gap-1">
      <input
        type="text"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Motivo"
        className="w-full rounded-lg border border-wears-tan/30 px-2 py-1 text-xs"
      />
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          const res = await voidGranizadoSale(saleId, reason);
          setPending(false);
          if (res.error) {
            setErr(res.error);
            return;
          }
          setOpen(false);
          router.refresh();
        }}
        className="text-xs font-semibold text-red-600 underline disabled:opacity-50"
      >
        {pending ? "Anulando..." : "Confirmar anulación"}
      </button>
      {err && <p className="text-xs text-red-600">{err}</p>}
    </div>
  );
}
