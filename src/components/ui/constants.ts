// Block 04 T0 介面合約：header／pool 實作者只能 import，不得修改本檔（要改請回報主管）。
import type { ProficiencyTier, ScoreState, SeriesFormat, Side } from "../../data/schema";
import type { CoverageBand, Decision } from "../../engine/types";

/** docs/02 §5.2 比分按鈕順序；BO5 鍵盤 1–9 依序對應 */
export const BO5_SCORES: readonly ScoreState[] = ["0:0","1:0","0:1","2:0","1:1","0:2","2:1","1:2","2:2"];
/** BO3 只有 4 種合法比分（與 store isScoreValidFor 一致）；鍵盤 1–4 依序對應，5–9 無作用 */
export const BO3_SCORES: readonly ScoreState[] = ["0:0","1:0","0:1","1:1"];

export function scoresFor(format: SeriesFormat): readonly ScoreState[] {
  return format === "BO3" ? BO3_SCORES : BO5_SCORES;
}

/** 「我方:對手」→ 下一場場次（0:0 → Game 1；2:1 → Game 4） */
export function gameNumberOf(s: ScoreState): number {
  return Number(s[0]) + Number(s[2]) + 1;
}

export const DECISION_META: Record<Decision, { label: string; icon: string; cls: string }> = {
  PLAY_NOW:       { label: "PLAY",  icon: "▶", cls: "text-play border-play/60 bg-play/10" },
  HOLD_FOR_LATER: { label: "HOLD",  icon: "⏸", cls: "text-hold border-hold/60 bg-hold/10" },
  CONDITIONAL:    { label: "COND",  icon: "◇", cls: "text-cond border-cond/60 bg-cond/10" },
};

export const TIER_META: Record<ProficiencyTier, { short: string; ring: string; text: string }> = {
  SIGNATURE: { short: "S", ring: "border-tier-signature", text: "text-tier-signature" },
  COMFORT:   { short: "C", ring: "border-tier-comfort",   text: "text-tier-comfort" },
  BACKUP:    { short: "B", ring: "border-tier-backup",    text: "text-tier-backup" },
};

export const BAND_META: Record<CoverageBand, { label: string; icon: string; cls: string }> = {
  BANKRUPT:            { label: "BANKRUPT", icon: "✕", cls: "text-bankrupt" },
  CRITICAL_1_BAN_RISK: { label: "CRITICAL", icon: "!", cls: "text-critical" },
  THIN:                { label: "THIN",     icon: "△", cls: "text-thin" },
  HEALTHY:             { label: "HEALTHY",  icon: "✓", cls: "text-healthy" },
};

export const SIDE_META: Record<Side, { text: string; border: string; bg: string }> = {
  BLUE: { text: "text-blue-side", border: "border-blue-side", bg: "bg-blue-side/10" },
  RED:  { text: "text-red-side",  border: "border-red-side",  bg: "bg-red-side/10" },
};
