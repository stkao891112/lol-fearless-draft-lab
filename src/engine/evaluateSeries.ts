// 引擎單一入口（docs/02 §2.1、docs/04 Block 02）
// 純函數：同樣的 (dataset, scoreState, overrides) 永遠得到同樣結果，不讀任何外部狀態。
import type { OverrideMap, ScoreState, SeriesDataset } from "../data/schema";
import { banRanking, oppDebtBan, type OppDebtResult } from "./ban";
import { bottleneckPlayer } from "./bottleneck";
import { resolveScoreState } from "./constants";
import {
  assignedEntry, availableChampionIds, buildTeamContext, getOverride, resolveOverrides,
  type TeamContext,
} from "./context";
import { blastRadius, coverage, coverageBands, rEffAll, zeroComfortLeft } from "./coverage";
import { ourChampionDebt } from "./debt";
import { hasFlexContention, maxMatching } from "./matching";
import { championPriority } from "./priority";
import type { EvaluatedChampion, EvaluatedSeries, TeamSummary } from "./types";

/** 同分最終依顯示名稱（固定 code-unit 比較，不受執行環境 locale 影響） */
function byName(dataset: SeriesDataset): (a: EvaluatedChampion, b: EvaluatedChampion) => number {
  const names = new Map(dataset.champions.map(c => [c.id, c.name]));
  const key = (id: string) => names.get(id) ?? id;
  return (a, b) => {
    const x = key(a.championId), y = key(b.championId);
    return x < y ? -1 : x > y ? 1 : 0;
  };
}

function summarize(ctx: TeamContext): TeamSummary {
  const cov = coverage(ctx);
  return {
    side: ctx.side,
    teamId: ctx.team.id,
    rEff: rEffAll(ctx),
    coverage: cov,
    bands: coverageBands(cov),
    matching: maxMatching(ctx),
    bottleneckPlayerId: bottleneckPlayer(ctx),
  };
}

/** 兩陣營共用的欄位 */
function baseChampion(ctx: TeamContext, championId: string): Omit<EvaluatedChampion, "priority"> {
  const assigned = assignedEntry(ctx, championId);
  if (!assigned) throw new Error(`英雄 ${championId} 不在 ${ctx.side} 的可用池中`);
  return {
    championId,
    side: ctx.side,
    assignedPlayerId: assigned.playerId,
    effectiveTier: assigned.tier,
    blastRadius: blastRadius(ctx, championId),
    zeroComfortLeft: zeroComfortLeft(ctx, championId),
    flexContention: hasFlexContention(ctx, championId),
    activeOverride: getOverride(ctx, championId),
  };
}

export function evaluateSeries(
  dataset: SeriesDataset, scoreState: ScoreState, overrides?: Partial<OverrideMap>,
): EvaluatedSeries {
  const { effectiveScoreState, wNow, wFuture } = resolveScoreState(dataset.format, scoreState);
  const resolved = resolveOverrides(dataset, overrides);
  const blueCtx = buildTeamContext(dataset, "BLUE", resolved);
  const redCtx = buildTeamContext(dataset, "RED", resolved);
  const nameOrder = byName(dataset);

  // ── 我方：Priority + DraftDebt + 決策燈號 ──
  const ourChampions: EvaluatedChampion[] = availableChampionIds(blueCtx).map(id => {
    const priority = championPriority(blueCtx, id);
    const debt = ourChampionDebt(blueCtx, id, priority.P, effectiveScoreState, wNow, wFuture);
    return { ...baseChampion(blueCtx, id), priority, ...debt };
  });
  ourChampions.sort((a, b) =>
    (b.netPickScore ?? 0) - (a.netPickScore ?? 0) || nameOrder(a, b));

  // ── 對手：OppDebtBan + Ban 清單 ──
  const redIds = availableChampionIds(redCtx);
  const priorities = new Map(redIds.map(id => [id, championPriority(redCtx, id)]));
  const scores = new Map<string, OppDebtResult>(redIds.map(id => {
    const p = priorities.get(id);
    if (!p) throw new Error(`缺少 ${id} 的 Priority`);
    return [id, oppDebtBan(redCtx, id, p.P, wFuture)];
  }));
  const { banList, baitWatch } = banRanking(redCtx, scores);
  const rankOf = new Map(banList.map(b => [b.championId, b.rank]));

  const oppChampions: EvaluatedChampion[] = redIds.map(id => {
    const priority = priorities.get(id);
    const s = scores.get(id);
    if (!priority || !s) throw new Error(`缺少 ${id} 的對手分數`);
    return {
      ...baseChampion(redCtx, id), priority,
      oppDebtBan: s.oppDebtBan, sBottle: s.sBottle, sFunc: s.sFunc,
      banRank: rankOf.get(id) ?? null,
    };
  });
  oppChampions.sort((a, b) =>
    (b.oppDebtBan ?? 0) - (a.oppDebtBan ?? 0) || nameOrder(a, b));

  return {
    scoreState, effectiveScoreState, wNow, wFuture,
    blue: summarize(blueCtx),
    red: summarize(redCtx),
    ourChampions, oppChampions, banList, baitWatch,
  };
}
