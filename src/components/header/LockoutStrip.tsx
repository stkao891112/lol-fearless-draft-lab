// T1 實作（MiniMax）。T0 stub：保留 export 名稱與無 props 的簽名。
// docs/02 §5.2 第 3 行：LOCKED (n) 已鎖死英雄一覽，依已完成場次分組。
import { useMemo } from "react";
import { useDraftStore } from "../../store/useDraftStore";
import { LockedChip } from "../ui/Badges";

export function LockoutStrip() {
  const dataset = useDraftStore((s) => s.dataset);
  const { completedGames, champions, ourTeam, opponent } = dataset;

  const nameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of champions) map.set(c.id, c.name);
    return map;
  }, [champions]);

  const total = completedGames.reduce(
    (n, g) => n + g.bluePicks.length + g.redPicks.length,
    0,
  );

  const nameOf = (id: string) => nameById.get(id) ?? id;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      <span className="font-semibold tracking-wider tabular-nums text-text">
        {total === 0 ? "LOCKED (0): none" : `LOCKED (${total}):`}
      </span>

      {total > 0 &&
        completedGames.map((g) => (
          <span key={g.gameNumber} className="inline-flex items-center gap-1">
            <span className="font-semibold tabular-nums">{`G${g.gameNumber}`}</span>
            <span className="inline-flex items-center gap-0.5">
              {g.bluePicks.map((id) => (
                <LockedChip key={`b-${id}`} name={nameOf(id)} side="BLUE" />
              ))}
            </span>
            <span aria-hidden className="text-line">|</span>
            <span className="inline-flex items-center gap-0.5">
              {g.redPicks.map((id) => (
                <LockedChip key={`r-${id}`} name={nameOf(id)} side="RED" />
              ))}
            </span>
          </span>
        ))
      }

      <span className="ml-auto inline-flex items-center gap-2">
        <span className="text-blue-side">{`Blue = ${ourTeam.tag}`}</span>
        <span className="text-red-side">{`Red = ${opponent.tag}`}</span>
      </span>
    </div>
  );
}
