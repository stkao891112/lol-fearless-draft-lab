// T3 實作｜docs/02 §3.2 Champion Priority
// 介面由 T0 定案，不可改函式名稱與參數。
import type { TeamContext } from "./context";
import { assignedEntry, entriesForChampion, getMeta, getOverride } from "./context";
import {
  LEVERAGE_WEIGHTS, META_DENOMINATOR, NEEDED_COVERAGE_BELOW, PRIORITY_WEIGHTS,
  PROF_COMFORT_OVERRIDE_BASE, PROF_WEIGHTS, SCARCITY_DENOMINATOR, clamp,
} from "./constants";
import { coverage, rEff } from "./coverage";
import { isLowSample, performance, shrunkWinRate, volume } from "./shrinkage";
import type { PriorityBreakdown } from "./types";

/**
 * 對 ctx 中每位持有 championId 的選手各算一次 P，取最大值（同分取 assignedEntry 那位）。
 * Needed(T) 以 coverage(ctx)（移除前）中 < 3.0 的功能計算。
 * n = 0：Prof = 有 COMFORT 覆寫（ctx.overrides 的 status === "COMFORT"）時 75，否則 0；vol／perf／shrunkWR 為 null。
 */
export function championPriority(ctx: TeamContext, championId: string): PriorityBreakdown {
  const holders = entriesForChampion(ctx, championId);
  if (holders.length === 0) throw new Error(`英雄 ${championId} 不在 Avail(T) 中`);
  const meta = getMeta(ctx, championId);
  const override = getOverride(ctx, championId);

  // 英雄層級（與選手無關）的分量
  const M = 100 * Math.min(1, (meta.pickRate + meta.banRate) / META_DENOMINATOR);
  const k = new Set(holders.map(e => e.playerId)).size;
  const flexBonus = Math.min(1, (k - 1) / 2);
  const cov = coverage(ctx);
  const primary = meta.primaryTags;
  const neededHits = primary.filter(g => cov[g] < NEEDED_COVERAGE_BELOW).length;
  const Fit = (100 * neededHits) / Math.max(1, primary.length);

  const assignedId = assignedEntry(ctx, championId)?.playerId;
  let best: PriorityBreakdown | undefined;
  for (const e of holders) {
    const n = e.games;
    let vol: number | null = null;
    let perf: number | null = null;
    let shrunkWR: number | null = null;
    let Prof: number;
    if (n === 0) {
      Prof = override.status === "COMFORT" ? PROF_COMFORT_OVERRIDE_BASE : 0;
    } else {
      vol = volume(n);
      perf = performance(e.wins, n);
      shrunkWR = shrunkWinRate(e.wins, n);
      Prof = PROF_WEIGHTS.vol * vol + PROF_WEIGHTS.perf * perf;
    }
    const scarcity = 1 - Math.min(1, (rEff(ctx, e.playerId) - e.weight) / SCARCITY_DENOMINATOR);
    const counterValue = e.counterValue;
    const L = 100 * clamp(
      LEVERAGE_WEIGHTS.flexBonus * flexBonus
      + LEVERAGE_WEIGHTS.scarcity * scarcity
      + LEVERAGE_WEIGHTS.counterValue * counterValue, 0, 1);
    const P = PRIORITY_WEIGHTS.M * M + PRIORITY_WEIGHTS.Prof * Prof
      + PRIORITY_WEIGHTS.L * L + PRIORITY_WEIGHTS.Fit * Fit;
    const rec: PriorityBreakdown = {
      M, Prof, L, Fit, P, flexBonus, scarcity, counterValue,
      vol, perf, shrunkWR, lowSample: isLowSample(n), playerId: e.playerId,
    };
    const tie = best !== undefined && Math.abs(P - best.P) <= 1e-9;
    if (best === undefined || (!tie && P > best.P) || (tie && e.playerId === assignedId)) best = rec;
  }
  if (best === undefined) throw new Error(`英雄 ${championId} 無法計算 Priority`);
  return best;
}
