import { CREW_RANKS } from "@/lib/crew-ranks";
import { RankBadge, RewardTile } from "@/components/crew-icons";

/** Escalera de rangos con la insignia de cada uno y sus premios. */
export default function CrewLadder({ photos }: { photos: Record<string, string> }) {
  return (
    <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {CREW_RANKS.map((r, i) => (
        <li key={r.name} className="overflow-hidden rounded-2xl border border-wears-tan/30 bg-white">
          <div className="flex items-center gap-3 bg-wears-black px-4 py-3 text-wears-cream">
            <RankBadge icon={r.icon} />
            <div className="min-w-0">
              <p className="text-2xl font-extrabold leading-none">{r.name}</p>
              <p className="mt-1 text-sm font-medium text-wears-tan">
                {r.miles ? `${r.miles.toLocaleString("es-VE")} millas` : "Al registrarte"}
              </p>
            </div>
            <span className="ml-auto text-3xl font-extrabold text-wears-tan/30">{i + 1}</span>
          </div>
          <div className="grid grid-cols-3 gap-3 p-4">
            {r.rewards.map((w) => (
              <RewardTile key={w.id} id={w.id} label={w.short} photoUrl={photos[w.id]} />
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}
