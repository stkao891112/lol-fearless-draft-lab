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

// ── Block 08 T0 合約：ChampionToken（Data Dragon 頭像＋SVG 備援） ──
import type { FunctionTag, Role } from "../../data/schema";

/** Data Dragon 版本固定寫死（錄影穩定；2026-12-19 最新正式版） */
export const DDRAGON_VERSION = "16.24.1";

/** Data Dragon 英雄方形頭像 URL；id 為 Data Dragon key（例如 "JarvanIV"） */
export function ddragonSquareUrl(championId: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${championId}.png`;
}

/** SVG 備援縮寫：取顯示名英文字母前 3 個、全大寫（"Jarvan IV" → "JAR"、"K'Sante" → "KSA"） */
export function tokenAbbr(name: string): string {
  return name.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
}

/** SVG 外環顏色 = 位置（列印也要清楚，選高對比色） */
export const ROLE_RING: Record<Role, string> = {
  TOP: "#EF4444", JGL: "#22C55E", MID: "#3B82F6", BOT: "#F59E0B", SUP: "#A855F7",
};

/** SVG 角落主功能圖示（primaryTags[0]），純文字字元，不需字型檔 */
export const TAG_GLYPH: Record<FunctionTag, string> = {
  ENGAGE: "⚔", FRONTLINE: "▣", AP_DAMAGE: "✦", AD_DAMAGE: "➶",
  SCALING: "↗", PEEL: "✚", PICK: "◎", LANE_PRESSURE: "»",
};

/** ChampionToken props（T3 實作；整合時主管替換 TokenAvatar 呼叫點） */
export interface ChampionTokenProps {
  championId: string;
  name: string;
  role?: Role | undefined;
  primaryTag?: FunctionTag | undefined;
  size?: number;          // px，預設 28
  /** true = 直接畫 SVG（列印頁使用） */
  forceSvg?: boolean;
}
