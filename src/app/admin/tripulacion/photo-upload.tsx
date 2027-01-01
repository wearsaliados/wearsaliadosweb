"use client";

import { useActionState } from "react";
import { uploadRewardPhoto, type AdminFormState } from "./actions";

const initial: AdminFormState = {};

export default function PhotoUpload({ rewardId, hasPhoto }: { rewardId: string; hasPhoto: boolean }) {
  const [state, action, pending] = useActionState(uploadRewardPhoto.bind(null, rewardId), initial);
  return (
    <form action={action} className="flex w-full flex-col items-center gap-1">
      <label className="flex min-h-[40px] w-full cursor-pointer items-center justify-center rounded-lg border border-dashed border-wears-tan/60 px-2 text-xs font-semibold text-wears-espresso">
        <input
          type="file"
          name="photo"
          accept="image/*"
          className="sr-only"
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
        />
        {pending ? "Subiendo..." : hasPhoto ? "Cambiar foto" : "Subir foto"}
      </label>
      {state.error && <p className="text-xs text-red-600">{state.error}</p>}
    </form>
  );
}
