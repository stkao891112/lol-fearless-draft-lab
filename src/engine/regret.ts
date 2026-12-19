// Block 08 T0 合約：Counterfactual Regret（docs/02 §3.7、黃金值 §3.8.6）。
// RegretDrawer 只能 import 本檔，不得修改（要改請回報主管）。
import type { OverrideMap, ScoreState, SeriesDataset } from "../data/schema";
import { buildTeamContext, resolveOverrides, withoutChampion } from "./context";
import { coverage, coverageBands, rEff } from "./coverage";
import { evaluateSeries } from "./evaluateSeries";
import type { BandMap, CoverageMap, Decision } from "./types";

export type RegretKind = "PICK" | "BAN";

/** 單一方案：PICK = 我方（BLUE）選走此英雄；BAN = Ban 掉對手（RED）此英雄 */
export interface RegretPlan {
  championId: string;
  /** PICK：DraftDebt；BAN：OppDebtBan */
  score: number;
  /** PICK 才有：決策燈號 */
  decision: Decision | null;
  /** 受影響選手（此英雄的指派選手） */
  playerId: string;
  playerHandle: string;
  rEffBefore: number;
  rEffAfter: number;
  /** 移除此英雄後該隊 8 大功能覆蓋與燈號 */
  coverageAfter: CoverageMap;
  bandsAfter: BandMap;
}

export interface RegretResult {
  kind: RegretKind;
  scoreState: ScoreState;
  a: RegretPlan;
  b: RegretPlan;
  /**
   * Regret(A vs B)，正值 = 選 A 比選 B 吃虧。
   * PICK：DraftDebt(A) − DraftDebt(B)；BAN：OppDebtBan(B) − OppDebtBan(A)。
   * 已四捨五入到 2 位。
   */
  regret: number;
  /** |regret| < 0.005 視為 EVEN */
  better: "A" | "B" | "EVEN";
}

const EPS = 0.005;
const round2 = (x: number): number => Math.round((x + Number.EPSILON) * 100) / 100;

/** PICK 模式候選：我方可選英雄；BAN 模式候選：對手可 Ban 英雄（皆依引擎排序） */
export function regretCandidates(
  dataset: SeriesDataset, scoreState: ScoreState, kind: RegretKind, overrides?: Partial<OverrideMap>,
): string[] {
  const r = evaluateSeries(dataset, scoreState, overrides);
  return (kind === "PICK" ? r.ourChampions : r.oppChampions).map(c => c.championId);
}

/** a 或 b 不在候選內（已鎖定、不存在）或 a === b 時回傳 null */
export function computeRegret(
  dataset: SeriesDataset, scoreState: ScoreState, kind: RegretKind,
  aId: string, bId: string, overrides?: Partial<OverrideMap>,
): RegretResult | null {
  if (aId === bId) return null;
  const r = evaluateSeries(dataset, scoreState, overrides);
  const side = kind === "PICK" ? "BLUE" : "RED";
  const list = kind === "PICK" ? r.ourChampions : r.oppChampions;
  const ctx = buildTeamContext(dataset, side, resolveOverrides(dataset, overrides));
  const players = side === "BLUE" ? dataset.ourTeam.players : dataset.opponent.players;

  const plan = (id: string): RegretPlan | null => {
    const c = list.find(x => x.championId === id);
    if (!c) return null;
    const score = kind === "PICK" ? c.draftDebt : c.oppDebtBan;
    if (score === undefined) return null;
    const after = withoutChampion(ctx, id);
    const cov = coverage(after);
    return {
      championId: id,
      score,
      decision: kind === "PICK" ? (c.decision ?? null) : null,
      playerId: c.assignedPlayerId,
      playerHandle: players.find(p => p.id === c.assignedPlayerId)?.handle ?? c.assignedPlayerId,
      rEffBefore: rEff(ctx, c.assignedPlayerId),
      rEffAfter: rEff(after, c.assignedPlayerId),
      coverageAfter: cov,
      bandsAfter: coverageBands(cov),
    };
  };

  const a = plan(aId);
  const b = plan(bId);
  if (!a || !b) return null;
  const regret = round2(kind === "PICK" ? a.score - b.score : b.score - a.score);
  const better = Math.abs(regret) < EPS ? "EVEN" : regret > 0 ? "B" : "A";
  return { kind, scoreState, a, b, regret, better };
}
