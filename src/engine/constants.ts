// 依 docs/02 §3.0～§3.6 的所有常數。引擎其他檔案一律從這裡取值，不可寫死數字。
import type { FunctionTag, ProficiencyTier, Role, ScoreState, SeriesFormat } from "../data/schema";
import type { CoverageBand, Decision } from "./types";

// §3.0
export const TIER_WEIGHT: Record<ProficiencyTier, number> = {
  SIGNATURE: 1.0,
  COMFORT: 0.75,
  BACKUP: 0.35,
};

/** 位置順序（同分判定與排序用）：TOP > JGL > MID > BOT > SUP */
export const ROLE_ORDER: readonly Role[] = ["TOP", "JGL", "MID", "BOT", "SUP"];

export const FUNCTION_TAGS: readonly FunctionTag[] = [
  "ENGAGE", "FRONTLINE", "AP_DAMAGE", "AD_DAMAGE",
  "SCALING", "PEEL", "PICK", "LANE_PRESSURE",
];

// §3.1 小樣本貝氏收縮：WR = (w + 2.5) / (n + 5)
export const SHRINK_PRIOR_WINS = 2.5;
export const SHRINK_PRIOR_GAMES = 5;
export const LOW_SAMPLE_MAX_EXCLUSIVE = 3; // 0 < n < 3 → Low Sample

// §3.2 Champion Priority
export const PRIORITY_WEIGHTS = { M: 0.40, Prof: 0.30, L: 0.20, Fit: 0.10 } as const;
export const META_DENOMINATOR = 0.85;
export const VOL_LOG_BASE_GAMES = 12;        // ln(1+n) / ln(13)
export const PERF_FLOOR = 0.35;
export const PERF_SPAN = 0.40;
export const PROF_WEIGHTS = { vol: 0.55, perf: 0.45 } as const;
export const PROF_COMFORT_OVERRIDE_BASE = 75; // n = 0 且有 COMFORT 覆寫
export const LEVERAGE_WEIGHTS = { flexBonus: 0.40, scarcity: 0.40, counterValue: 0.20 } as const;
export const SCARCITY_DENOMINATOR = 3;
export const NEEDED_COVERAGE_BELOW = 3.0;     // Needed(T)：覆蓋值 < 3.0

// §3.3 Score-State 權重
export const SCORE_WEIGHTS: Record<ScoreState, { wNow: number; wFuture: number }> = {
  "0:0": { wNow: 1.00, wFuture: 1.00 },
  "1:0": { wNow: 0.95, wFuture: 1.05 },
  "0:1": { wNow: 1.05, wFuture: 0.95 },
  "2:0": { wNow: 0.85, wFuture: 1.10 },
  "1:1": { wNow: 1.05, wFuture: 0.90 },
  "0:2": { wNow: 1.40, wFuture: 0.35 },
  "2:1": { wNow: 0.85, wFuture: 1.05 },
  "1:2": { wNow: 1.35, wFuture: 0.25 },
  "2:2": { wNow: 1.50, wFuture: 0.00 },
};

/** BO3 比分 → 對應 BO5 權重列 */
export const BO3_SCORE_MAP: Partial<Record<ScoreState, ScoreState>> = {
  "0:0": "1:1",
  "1:0": "2:1",
  "0:1": "1:2",
  "1:1": "2:2",
};

/** D_reveal 歸零的比分（BO3 以映射後比分判斷） */
export const REVEAL_ZERO_STATES: readonly ScoreState[] = ["0:2", "1:2", "2:2"];

/** 依賽制取得實際查表比分與權重 */
export function resolveScoreState(format: SeriesFormat, scoreState: ScoreState): {
  effectiveScoreState: ScoreState; wNow: number; wFuture: number;
} {
  let effective: ScoreState = scoreState;
  if (format === "BO3") {
    const mapped = BO3_SCORE_MAP[scoreState];
    if (mapped === undefined) throw new Error(`BO3 不支援比分 ${scoreState}`);
    effective = mapped;
  }
  const w = SCORE_WEIGHTS[effective];
  return { effectiveScoreState: effective, wNow: w.wNow, wFuture: w.wFuture };
}

// §3.4 覆蓋值
export const TAG_WEIGHT_PRIMARY = 1.0;
export const TAG_WEIGHT_SECONDARY = 0.5;
/** 半開區間下界：< 1.0 BANKRUPT、[1,2) CRITICAL、[2,3) THIN、≥ 3 HEALTHY */
export const BAND_THRESHOLDS = { critical: 1.0, thin: 2.0, healthy: 3.0 } as const;
export const BAND_PENALTY: Record<CoverageBand, number> = {
  BANKRUPT: 100,
  CRITICAL_1_BAN_RISK: 65,
  THIN: 25,
  HEALTHY: 0,
};
/** 連邊門檻：二分圖只連 SIGNATURE／COMFORT */
export const MATCHING_TIERS: readonly ProficiencyTier[] = ["SIGNATURE", "COMFORT"];

// §3.5 我方債務
export const D_FUNC_WEIGHTS = { max: 0.70, avg: 0.30 } as const;
export const D_RAW_WEIGHTS = { pool: 0.50, func: 0.50 } as const;
export const DRAFT_INSURANCE_BONUS = 20;
export const REVEAL_COST_DEBT = 25;
export const DECISION_THRESHOLDS = {
  holdDebtMin: 65, holdWFutureMin: 0.80,
  playNetMin: 20, playDebtMaxExclusive: 55,
} as const;
export const DECISION_ORDER: readonly Decision[] = ["HOLD_FOR_LATER", "PLAY_NOW", "CONDITIONAL"];

// §3.6 對手 Ban 推薦
export const OPP_DEBT_WEIGHTS = { pOpp: 0.35, sBottle: 0.35, sFunc: 0.30 } as const;
export const OPP_DEBT_FUTURE_MULTIPLIER = 0.10; // × (1 + 0.10 · W_future)

export const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
