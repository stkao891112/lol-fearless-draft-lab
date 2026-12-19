// T2 實作｜docs/02 §3.0 R_eff、§3.4 覆蓋值／燈號／Blast Radius
// 介面由 T0 定案，不可改函式名稱與參數；實作時刪除 throw。
import type { FunctionTag } from "../data/schema";
import {
  BAND_PENALTY,
  BAND_THRESHOLDS,
  FUNCTION_TAGS,
  MATCHING_TIERS,
  TAG_WEIGHT_PRIMARY,
  TAG_WEIGHT_SECONDARY,
} from "./constants";
import {
  assignedEntry,
  entriesForPlayer,
  getMeta,
  withoutChampion,
} from "./context";
import type { TeamContext } from "./context";
import type { BandMap, CoverageBand, CoverageMap } from "./types";

/** R_eff(p) = Σ_{c∈Avail(p)} TierWeight(c,p)；選手不在 ctx 中（池全空）回傳 0 */
export function rEff(ctx: TeamContext, playerId: string): number {
  return entriesForPlayer(ctx, playerId).reduce((sum, e) => sum + e.weight, 0);
}

/** 隊上 5 位選手（ctx.team.players）各自的 R_eff，池全空者為 0 */
export function rEffAll(ctx: TeamContext): Record<string, number> {
  const out: Record<string, number> = {};
  for (const player of ctx.team.players) out[player.id] = rEff(ctx, player.id);
  return out;
}

/** Cov(T,g) = Σ_{c∈Distinct(Avail)} TagWeight(c,g) · max_p TierWeight(c,p)；8 個 tag 全部有值 */
export function coverage(ctx: TeamContext): CoverageMap {
  const out = {} as CoverageMap;
  for (const tag of FUNCTION_TAGS) out[tag] = 0;

  // 跨位英雄只算一次：取所有持有者的最大 weight
  const maxWeight = new Map<string, number>();
  for (const entry of ctx.entries) {
    const prev = maxWeight.get(entry.championId);
    if (prev === undefined || entry.weight > prev) maxWeight.set(entry.championId, entry.weight);
  }

  for (const [championId, weight] of maxWeight) {
    const meta = getMeta(ctx, championId);
    for (const tag of meta.primaryTags) out[tag] += TAG_WEIGHT_PRIMARY * weight;
    for (const tag of meta.secondaryTags) out[tag] += TAG_WEIGHT_SECONDARY * weight;
  }
  // 浮點累加可能得到 2.9999999999 → 燈號誤判為 THIN；權重皆為 0.025 的倍數，收斂到 1e-9 不影響任何真實值
  for (const tag of FUNCTION_TAGS) out[tag] = Math.round(out[tag] * 1e9) / 1e9;
  return out;
}

/** 半開區間：<1 BANKRUPT、[1,2) CRITICAL_1_BAN_RISK、[2,3) THIN、≥3 HEALTHY */
export function coverageBand(value: number): CoverageBand {
  if (value < BAND_THRESHOLDS.critical) return "BANKRUPT";
  if (value < BAND_THRESHOLDS.thin) return "CRITICAL_1_BAN_RISK";
  if (value < BAND_THRESHOLDS.healthy) return "THIN";
  return "HEALTHY";
}

export function coverageBands(cov: CoverageMap): BandMap {
  const out = {} as BandMap;
  for (const tag of FUNCTION_TAGS) out[tag] = coverageBand(cov[tag]);
  return out;
}

/** BAND_PENALTY[coverageBand(value)]：100／65／25／0 */
export function bandPenalty(value: number): number {
  return BAND_PENALTY[coverageBand(value)];
}

/** Blast(c,T) = { g | Cov(T,g) ≥ 1.0 ∧ Cov(T∖c,g) < 1.0 }，依 FUNCTION_TAGS 順序 */
export function blastRadius(ctx: TeamContext, championId: string): FunctionTag[] {
  const before = coverage(ctx);
  const after = coverage(withoutChampion(ctx, championId));
  return FUNCTION_TAGS.filter(
    tag => before[tag] >= BAND_THRESHOLDS.critical && after[tag] < BAND_THRESHOLDS.critical,
  );
}

/** §3.4：移除 c 後，c 的指派選手（移除前的 assignedEntry）已無 SIGNATURE／COMFORT */
export function zeroComfortLeft(ctx: TeamContext, championId: string): boolean {
  const assigned = assignedEntry(ctx, championId);
  if (assigned === undefined) return false;
  const after = withoutChampion(ctx, championId);
  return !entriesForPlayer(after, assigned.playerId).some(e => MATCHING_TIERS.includes(e.tier));
}
