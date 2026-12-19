// T3 實作｜docs/02 §3.5 我方 DraftDebt／NetPickScore／決策燈號
// 介面由 T0 定案，不可改函式名稱與參數。
import type { ScoreState } from "../data/schema";
import type { TeamContext } from "./context";
import { assignedEntry, getMeta, hasTacticalTag, withoutChampion } from "./context";
import {
  D_FUNC_WEIGHTS, D_RAW_WEIGHTS, DECISION_THRESHOLDS, DRAFT_INSURANCE_BONUS,
  REVEAL_COST_DEBT, REVEAL_ZERO_STATES, clamp,
} from "./constants";
import { bandPenalty, coverage, rEff } from "./coverage";
import type { Decision } from "./types";

/** D_pool = 100 · TierWeight(c,p) / max(1, R_eff(p))，p = 指派選手；withInsurance 時 min(100, +20) */
export function poolDebt(ctx: TeamContext, championId: string, withInsurance: boolean): number {
  const e = assignedEntry(ctx, championId);
  if (!e) throw new Error(`英雄 ${championId} 不在 Avail(T) 中`);
  // R_eff 用移除前（含 c 本身）
  let d = (100 * e.weight) / Math.max(1, rEff(ctx, e.playerId));
  if (withInsurance) d = Math.min(100, d + DRAFT_INSURANCE_BONUS);
  return d;
}

/** D_func = 0.70 · max_g π_g + 0.30 · avg_g π_g；g ∈ primaryTags(c)，π_g = bandPenalty(Cov(T∖c, g)) */
export function funcDebt(ctx: TeamContext, championId: string): number {
  const primary = getMeta(ctx, championId).primaryTags;
  if (primary.length === 0) return 0;
  const after = coverage(withoutChampion(ctx, championId));
  const pens = primary.map(g => bandPenalty(after[g]));
  const max = Math.max(...pens);
  const avg = pens.reduce((s, x) => s + x, 0) / pens.length;
  return D_FUNC_WEIGHTS.max * max + D_FUNC_WEIGHTS.avg * avg;
}

/** effectiveScoreState 為 BO3 映射後比分；REVEAL_COST 且不在 REVEAL_ZERO_STATES → 25 */
export function revealDebt(hasRevealCost: boolean, effectiveScoreState: ScoreState): number {
  return hasRevealCost && !REVEAL_ZERO_STATES.includes(effectiveScoreState) ? REVEAL_COST_DEBT : 0;
}

/** 嚴格 if / else if / else：HOLD_FOR_LATER → PLAY_NOW → CONDITIONAL */
export function decide(draftDebt: number, netPickScore: number, wFuture: number): Decision {
  const t = DECISION_THRESHOLDS;
  if (draftDebt >= t.holdDebtMin && wFuture >= t.holdWFutureMin) return "HOLD_FOR_LATER";
  else if (netPickScore >= t.playNetMin && draftDebt < t.playDebtMaxExclusive) return "PLAY_NOW";
  else return "CONDITIONAL";
}

export interface OurDebtResult {
  dPool: number; dFunc: number; dReveal: number; dRaw: number;
  draftDebt: number; netPickScore: number; decision: Decision;
}

/**
 * 我方英雄完整債務。保險／曝光標籤一律從 ctx.overrides 讀（hasTacticalTag）。
 * priorityP = championPriority(ctx, c).P；wFuture = 0 時 DraftDebt 嚴格為 0。
 */
export function ourChampionDebt(
  ctx: TeamContext, championId: string, priorityP: number,
  effectiveScoreState: ScoreState, wNow: number, wFuture: number,
): OurDebtResult {
  const dPool = poolDebt(ctx, championId, hasTacticalTag(ctx, championId, "DRAFT_INSURANCE"));
  const dFunc = funcDebt(ctx, championId);
  const dReveal = revealDebt(hasTacticalTag(ctx, championId, "REVEAL_COST"), effectiveScoreState);
  const dRaw = Math.min(100, D_RAW_WEIGHTS.pool * dPool + D_RAW_WEIGHTS.func * dFunc + dReveal);
  const draftDebt = wFuture === 0 ? 0 : clamp(wFuture * dRaw, 0, 100);
  const netPickScore = wNow * priorityP - draftDebt;
  return { dPool, dFunc, dReveal, dRaw, draftDebt, netPickScore, decision: decide(draftDebt, netPickScore, wFuture) };
}
