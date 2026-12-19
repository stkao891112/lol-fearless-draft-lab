// Block 05 T1 實作｜docs/02 §5.2 BAN RECOMMENDATIONS、§5.1 色彩、§5.6 防呆。
// 資料：useEvaluatedSeries() 的 banList／baitWatch／oppChampions（reasons.headline）。
// 燈號一律「顏色＋文字＋圖示」三重編碼（§5.1），不只靠顏色。
import { useMemo } from "react";
import type { EvaluatedChampion } from "../../engine/types";
import { fmt2 } from "../../engine/reasons";
import { useEvaluatedSeries } from "../../store/selectors";
import { useDraftStore } from "../../store/useDraftStore";

interface BanBoardProps {
  /** 滑過某 Ban 列時呼叫 championId；離開時呼叫 null（給 FunctionMatrix 預覽） */
  onHoverBan: (championId: string | null) => void;
}

/** 只列前 5 名（§5.2 線框；完整清單在 War Room／Prep Sheet） */
const MAX_ROWS = 5;
/** §5.6：所有 Ban 候選都被排除 */
const EMPTY_TEXT = "No ban candidates — every option is Ignored or flagged as Bait.";

interface BanRow {
  championId: string;
  rank: number;
  pinned: boolean;
  displayName: string;
  oppDebtBan: number;
  scoreText: string;
  doubleBankruptcy: boolean;
  headline: string;
}

export function BanBoard({ onHoverBan }: BanBoardProps) {
  const series = useEvaluatedSeries();
  const dataset = useDraftStore(s => s.dataset);
  const selectChampion = useDraftStore(s => s.selectChampion);

  const nameById = useMemo(
    () => new Map(dataset.champions.map(c => [c.id, c.name])),
    [dataset],
  );
  const champById = useMemo(
    () => new Map<string, EvaluatedChampion>(series.oppChampions.map(c => [c.championId, c])),
    [series],
  );

  const rows: BanRow[] = [];
  for (const entry of series.banList.slice(0, MAX_ROWS)) {
    const champ = champById.get(entry.championId);
    if (champ === undefined) continue; // banList 必為 oppChampions 的子集；保險起見跳過
    const oppDebtBan = champ.oppDebtBan ?? 0;
    rows.push({
      championId: champ.championId,
      rank: entry.rank,
      pinned: entry.pinned,
      displayName: nameById.get(champ.championId) ?? champ.championId,
      oppDebtBan,
      scoreText: fmt2(oppDebtBan),
      doubleBankruptcy: champ.blastRadius.length >= 2,
      headline: champ.reasons?.headline ?? "",
    });
  }

  const baitText = series.baitWatch
    .map(b => `${nameById.get(b.championId) ?? b.championId} (was #${b.wouldBeRank})`)
    .join(", ");

  return (
    <div data-testid="ban-board" className="flex min-w-0 flex-col gap-1.5">
      <h3 className="min-w-0 truncate text-xs font-semibold tracking-widest text-muted">
        BAN RECOMMENDATIONS
      </h3>

      {rows.length === 0 ? (
        <p className="min-w-0 rounded border border-line bg-panel px-2 py-1.5 text-[11px] text-muted">
          {EMPTY_TEXT}
        </p>
      ) : (
        rows.map(row => {
          const width = Math.min(100, Math.max(0, row.oppDebtBan));
          return (
            <button
              key={row.championId}
              type="button"
              data-testid={`ban-row-${row.championId}`}
              onMouseEnter={() => { onHoverBan(row.championId); }}
              onMouseLeave={() => { onHoverBan(null); }}
              onFocus={() => { onHoverBan(row.championId); }}
              onBlur={() => { onHoverBan(null); }}
              onClick={() => { selectChampion({ side: "RED", championId: row.championId }); }}
              className="flex w-full min-w-0 max-w-full flex-col gap-1 rounded border border-line bg-panel px-2 py-1.5 text-left hover:border-muted focus-visible:border-muted"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0 text-[11px] font-semibold tabular-nums text-muted">
                  #{row.rank}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs font-semibold text-text">
                  {row.displayName}
                </span>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-text">
                  {row.scoreText}
                </span>
                <span
                  aria-hidden
                  className="h-1 w-8 min-w-0 shrink overflow-hidden rounded bg-line"
                >
                  <span
                    className="block h-full rounded bg-red-side"
                    style={{ width: `${width}%` }}
                  />
                </span>
                {row.pinned && (
                  <span
                    title="MUST BAN"
                    className="shrink-0 rounded border border-hold/60 bg-hold/10 px-1 text-[10px] font-semibold leading-4 text-hold"
                  >
                    <span aria-hidden>⚑ </span>MUST BAN
                  </span>
                )}
                {row.doubleBankruptcy && (
                  <span
                    title="DOUBLE BANKRUPTCY"
                    className="shrink-0 rounded border border-bankrupt bg-bankrupt/10 px-1 text-[10px] font-semibold leading-4 text-bankrupt"
                  >
                    <span aria-hidden>✕ </span>DOUBLE BANKRUPTCY
                  </span>
                )}
              </span>
              <span
                className="min-w-0 truncate text-[11px] text-muted"
                title={row.headline}
              >
                {row.headline}
              </span>
            </button>
          );
        })
      )}

      {baitText !== "" && (
        <p className="min-w-0 truncate text-[11px] font-medium text-hold" title={`Bait Watch: ${baitText}`}>
          {`Bait Watch: ${baitText}`}
        </p>
      )}
    </div>
  );
}
