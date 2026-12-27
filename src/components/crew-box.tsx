"use client";

import { useState, useTransition } from "react";
import { crewAward, crewDeliver, crewFind, type CrewAwardResult } from "@/lib/crew-actions";
import type { MemberView } from "@/lib/crew";
import { CREW_RANKS, prettyPhone } from "@/lib/crew-ranks";
import { CrewIcon, RankBadge } from "@/components/crew-icons";

/**
 * Recuadro "Tripulación Wears" de la caja: busca al cliente por WhatsApp,
 * lo inscribe si es nuevo, suma las millas de la venta y deja listo el
 * mensaje de WhatsApp. Sin venta (saleRef vacío) sirve para inscribir o
 * entregar premios.
 */
export default function CrewBox({ saleRef, total }: { saleRef?: string | null; total?: number }) {
  const miles = Math.floor(total ?? 0);
  const [phone, setPhone] = useState("");
  const [found, setFound] = useState<{ phone: string; member: MemberView | null } | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [refPhone, setRefPhone] = useState("");
  const [result, setResult] = useState<CrewAwardResult | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const member = result?.member ?? found?.member ?? null;

  function find(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    start(async () => {
      const r = await crewFind(phone);
      if (r.error) return setError(r.error);
      setFound({ phone: r.phone!, member: r.member ?? null });
      setResult(null);
    });
  }

  function award() {
    setError("");
    start(async () => {
      const r = await crewAward({ phone: found!.phone, firstName, lastName, refPhone, saleRef: saleRef || null });
      if (r.error) return setError(r.error);
      setResult(r);
    });
  }

  function deliver(rewardId: string) {
    if (!member) return;
    setError("");
    start(async () => {
      const r = await crewDeliver(member.id, rewardId);
      if (r.error) return setError(r.error);
      if (r.member) {
        if (result) setResult({ ...result, member: r.member });
        else setFound({ phone: r.member.phone, member: r.member });
      }
    });
  }

  function reset() {
    setPhone("");
    setFound(null);
    setFirstName("");
    setLastName("");
    setRefPhone("");
    setResult(null);
    setError("");
  }

  const canAwardSale = !!saleRef && miles >= 1;
  const awarded = !!result;

  return (
    <div className="overflow-hidden rounded-2xl border border-wears-tan/40 bg-white text-left">
      <div className="flex items-center gap-3 bg-wears-black px-4 py-3 text-wears-cream">
        <RankBadge icon="r1" size="sm" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-wears-tan">Tripulación Wears</p>
          <p className="text-sm text-wears-sand/80">
            {canAwardSale ? `Esta compra suma ${miles} millas` : "Inscribe o entrega premios"}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-4">
        {!found && (
          <form onSubmit={find} className="flex flex-col gap-2">
            <label className="text-sm font-medium text-wears-espresso" htmlFor="crew-phone">
              WhatsApp del cliente
            </label>
            <div className="flex gap-2">
              <input
                id="crew-phone"
                inputMode="tel"
                autoComplete="off"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0414 123 4567"
                className="min-h-[48px] min-w-0 flex-1 rounded-xl border border-wears-tan/40 px-3 text-base"
              />
              <button
                type="submit"
                disabled={pending || !phone.trim()}
                className="min-h-[48px] rounded-xl bg-wears-black px-4 font-semibold text-wears-cream disabled:opacity-50"
              >
                {pending ? "..." : "Buscar"}
              </button>
            </div>
          </form>
        )}

        {found && !member && !awarded && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-wears-espresso/80">
              <b>{prettyPhone(found.phone)}</b> es cliente nuevo. Se inscribe como tripulante
              {canAwardSale ? " con esta compra." : "."}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Nombre"
                aria-label="Nombre"
                className="min-h-[48px] min-w-0 rounded-xl border border-wears-tan/40 px-3 text-base"
              />
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Apellido"
                aria-label="Apellido"
                className="min-h-[48px] min-w-0 rounded-xl border border-wears-tan/40 px-3 text-base"
              />
            </div>
            <input
              value={refPhone}
              onChange={(e) => setRefPhone(e.target.value)}
              inputMode="tel"
              placeholder="¿Quién lo invitó? WhatsApp (opcional)"
              aria-label="WhatsApp de quien lo invitó (opcional)"
              className="min-h-[48px] rounded-xl border border-wears-tan/40 px-3 text-base"
            />
            <button
              type="button"
              onClick={award}
              disabled={pending || !firstName.trim() || !lastName.trim()}
              className="min-h-[52px] rounded-xl bg-wears-gold px-4 font-bold text-wears-black disabled:opacity-50"
            >
              {pending ? "Guardando..." : canAwardSale ? `Inscribir y sumar ${miles} millas` : "Inscribir tripulante"}
            </button>
          </div>
        )}

        {member && (
          <div className="flex flex-col gap-3">
            {awarded && (result!.miles ?? 0) > 0 && (
              <p className="font-serif text-3xl font-bold text-wears-gold">+{result!.miles} millas</p>
            )}
            {awarded && result!.created && (
              <p className="text-sm font-semibold text-emerald-700">
                Nuevo tripulante {member.numberLabel}
                {result!.gift ? " · incluye 30 millas de regalo (Primeros 100)" : ""}
              </p>
            )}
            {awarded && result!.referrerName && (
              <p className="text-sm text-emerald-700">
                Vino invitado por {result!.referrerName}: los dos ganaron 20 millas.
              </p>
            )}
            {awarded && result!.rankUp && !result!.created && (
              <p className="text-sm font-semibold text-emerald-700">¡Subió a {member.rankName}!</p>
            )}

            <div className="flex items-center gap-3">
              <RankBadge icon={CREW_RANKS[member.level].icon} />
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {member.firstName} {member.lastName}
                </p>
                <p className="text-sm text-wears-espresso/70">
                  {member.numberLabel} · {member.rankName} · <b>{member.yearMiles}</b> millas
                </p>
                {member.nextName && (
                  <p className="text-xs text-wears-espresso/60">
                    Faltan {member.nextMissing} para {member.nextName}
                  </p>
                )}
              </div>
            </div>

            {member.pending.length > 0 && (
              <div className="rounded-xl bg-wears-cream/70 p-3">
                <p className="mb-2 text-sm font-semibold">Premios por entregar</p>
                <ul className="flex flex-col gap-2">
                  {member.pending.map((p) => (
                    <li key={p.id} className="flex items-center gap-2">
                      <span className="text-wears-gold">
                        <CrewIcon id={p.id} className="h-6 w-6" />
                      </span>
                      <span className="min-w-0 flex-1 text-sm">{p.label}</span>
                      <button
                        type="button"
                        onClick={() => deliver(p.id)}
                        disabled={pending}
                        className="min-h-[44px] rounded-lg border border-wears-gold px-3 text-sm font-semibold disabled:opacity-50"
                      >
                        Entregar
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!awarded && canAwardSale && (
              <button
                type="button"
                onClick={award}
                disabled={pending}
                className="min-h-[52px] rounded-xl bg-wears-gold px-4 font-bold text-wears-black disabled:opacity-50"
              >
                {pending ? "Guardando..." : `Sumar ${miles} millas`}
              </button>
            )}

            {!result?.messages?.length && (
              <a
                href={member.cardLinkWa}
                target="_blank"
                rel="noopener noreferrer"
                className="text-center text-sm font-semibold text-[#1A8A47] underline"
              >
                Enviarle su tarjeta por WhatsApp
              </a>
            )}

            {result?.messages?.map((m) => (
              <a
                key={m.url}
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[52px] items-center justify-center rounded-xl bg-[#1FA855] px-4 text-center font-bold text-white"
              >
                {m.label}
              </a>
            ))}
          </div>
        )}

        {error && <p className="text-sm font-medium text-red-600">{error}</p>}

        {found && (
          <button type="button" onClick={reset} className="w-fit text-sm text-wears-espresso/70 underline">
            {awarded ? "Otro cliente" : "Cambiar número"}
          </button>
        )}
      </div>
    </div>
  );
}
