// T2 實作（MiniMax）｜docs/02 §5.2 左右欄、§5.6 防呆顯示。
// 資料一律從 selector（useEvaluatedSeries）與 store dataset 取得，不自行呼叫 evaluateSeries。
import { useMemo, useState } from "react";
import type { Role, SeriesDataset, Side } from "../../data/schema";
import { ROLE_ORDER } from "../../engine/constants";
import type { EvaluatedChampion, EvaluatedSeries, TeamSummary } from "../../engine/types";
import { useEvaluatedSeries } from "../../store/selectors";
import { useDraftStore } from "../../store/useDraftStore";
import { SIDE_META } from "../ui/constants";
import { ChampionCard } from "./ChampionCard";
import { PlayerRow } from "./PlayerRow";
import { RegretDrawer } from "../regret/RegretDrawer";

/** 兩位小數；先加 1e-9 吸收浮點誤差，與引擎 fmt2 顯示一致 */
function fmt2(x: number): string {
  const r = Math.round((x + Math.sign(x) * 1e-9) * 100) / 100;
  return (Object.is(r, -0) ? 0 : r).toFixed(2);
}

function poolGamesOf(dataset: SeriesDataset, side: Side): Map<string, number> {
  const team = side === "BLUE" ? dataset.ourTeam : dataset.opponent;
  const map = new Map<string, number>();
  for (const player of team.players) {
    for (const item of player.pool) {
      map.set(`${player.id}\u0000${item.championId}`, item.games);
    }
  }
  return map;
}

function championNamesOf(dataset: SeriesDataset): Map<string, string> {
  return new Map(dataset.champions.map(c => [c.id, c.name]));
}

/** 依陣營排序：BLUE → netPickScore 高→低；RED → oppDebtBan 高→低 */
function sortCards(side: Side, cards: EvaluatedChampion[]): EvaluatedChampion[] {
  const value = (c: EvaluatedChampion): number =>
    side === "BLUE" ? (c.netPickScore ?? 0) : (c.oppDebtBan ?? 0);
  return [...cards].sort((a, b) => value(b) - value(a));
}

export function PoolColumn({ side }: { side: Side }) {
  const series: EvaluatedSeries = useEvaluatedSeries();
  const dataset = useDraftStore(s => s.dataset);

  const team = side === "BLUE" ? dataset.ourTeam : dataset.opponent;
  const summary: TeamSummary = side === "BLUE" ? series.blue : series.red;
  const champions = side === "BLUE" ? series.ourChampions : series.oppChampions;

  const gamesByPlayerChampion = useMemo(() => poolGamesOf(dataset, side), [dataset, side]);
  const nameById = useMemo(() => championNamesOf(dataset), [dataset]);
  const tagById = useMemo(() => new Map(dataset.champions.map(c => [c.id, c.primaryTags[0]])), [dataset]);
  const [compareOpen, setCompareOpen] = useState(false);
  const players = useMemo(
    () => [...team.players].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)),
    [team],
  );

  // BLUE：Protect 選手（reasons 優先，否則 Bottleneck）；RED：Bottleneck Spotlight
  const spotlightPlayerId = side === "BLUE"
    ? (series.protect?.playerId ?? summary.bottleneckPlayerId)
    : summary.bottleneckPlayerId;
  const spotlightPlayer = team.players.find(p => p.id === spotlightPlayerId);
  const spotlightHandle = spotlightPlayer?.handle ?? spotlightPlayerId;
  const spotlightREff = summary.rEff[spotlightPlayerId] ?? 0;

  const holdNames = champions
    .filter(c => c.decision === "HOLD_FOR_LATER")
    .map(c => nameById.get(c.championId) ?? c.championId);

  const title = side === "BLUE"
    ? `OUR TEAM · ${team.name.toUpperCase()}`
    : `OPPONENT · ${team.name.toUpperCase()}`;

  return (
    <div className="flex min-w-0 flex-col gap-2 p-3">
      <div className="min-w-0">
        <h2 className={`truncate text-xs font-semibold tracking-widest ${SIDE_META[side].text}`}>
          {title}
        </h2>
        <p className="mt-0.5 truncate text-[11px] font-medium text-text">
          <span aria-hidden>{"◆ "}</span>
          {side === "BLUE"
            ? `PROTECT: ${spotlightHandle} ${fmt2(spotlightREff)}`
            : `BOTTLENECK: ${spotlightHandle}`}
        </p>
      </div>

      {summary.matching.unmatchedRoles.map((role: Role) => (
        <p key={role}
          className="min-w-0 rounded border border-bankrupt bg-bankrupt/10 px-2 py-1 text-[11px] font-semibold text-bankrupt">
          ROLE GAP: {role} has no reliable champion left.
        </p>
      ))}

      {players.map(player => {
        const cards = sortCards(
          side,
          champions.filter(c => c.assignedPlayerId === player.id),
        );
        // §5.6：該選手名下（assignedPlayerId）已無 SIGNATURE／COMFORT
        const zeroComfortLeft = !cards.some(
          c => c.effectiveTier === "SIGNATURE" || c.effectiveTier === "COMFORT",
        );
        return (
          <PlayerRow
            key={player.id}
            side={side}
            role={player.role}
            handle={player.handle}
            rEffText={fmt2(summary.rEff[player.id] ?? 0)}
            spotlight={player.id === spotlightPlayerId}
            zeroComfortLeft={zeroComfortLeft}
          >
            {cards.map(card => (
              <ChampionCard
                key={card.championId}
                side={side}
                champion={card}
                displayName={nameById.get(card.championId) ?? card.championId}
                role={player.role}
                primaryTag={tagById.get(card.championId)}
                games={gamesByPlayerChampion.get(`${player.id}\u0000${card.championId}`) ?? 0}
              />
            ))}
          </PlayerRow>
        );
      })}

      {side === "BLUE" && (
        <div className="flex min-w-0 items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[11px] font-medium text-muted">
            HOLD LIST: {holdNames.length > 0 ? holdNames.join(", ") : "—"}
          </p>
          <button
            type="button"
            onClick={() => { setCompareOpen(true); }}
            className="shrink-0 rounded border border-line bg-bg px-2 py-0.5 text-[11px] font-semibold text-muted hover:text-text"
          >
            ⇄ Compare A/B (Regret)
          </button>
          <RegretDrawer open={compareOpen} onClose={() => { setCompareOpen(false); }} />
        </div>
      )}
    </div>
  );
}
