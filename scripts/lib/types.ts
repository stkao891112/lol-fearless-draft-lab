// Block 07 T0 合約：離線腳本共用型別（docs/02 §6.1、§6.2）
// ⚠ GRID 原始檔逐行格式未公開於規格；以下 RawGameLine 為本專案假設格式，
//   接上真實 GRID 匯出時只需改 parse.ts 的轉換層，aggregate 不動。
import type { FunctionTag, ProficiencyTier, Role, SeriesFormat } from "../../src/data/schema.ts";

// ── ingest-grid ─────────────────────────────────────────
/** JSONL 一行＝一場比賽。未列出的欄位（時間軸、座標、經濟、事件序列）一律丟棄。 */
export interface RawPlayerLine {
  id: string;
  handle: string;
  role: Role;
  championId: string;
}
export interface RawTeamLine {
  id: string;
  name: string;
  tag: string; // ≤ 4 字
  won: boolean;
  players: RawPlayerLine[]; // 恰 5 人
  bans: string[]; // 該隊本場 ban，0～5
}
export interface RawGameLine {
  seriesId: string;
  gameNumber: number; // 1～5
  startedAt: string; // ISO datetime
  teams: [RawTeamLine, RawTeamLine];
}

/** src/data/champion-tags.json：手動維護，非 GRID 資料。key = championId */
export interface ChampionTagEntry {
  name: string;
  primaryTags: FunctionTag[];
  secondaryTags: FunctionTag[];
  counterValue: number; // 0～1
}
export type ChampionTagsFile = Record<string, ChampionTagEntry>;

export interface IngestOptions {
  teamA: string; // → ourTeam（BLUE）
  teamB: string; // → opponent（RED）
  since?: string; // YYYY-MM-DD；startedAt 的日期部分 >= since 才納入
  format: SeriesFormat; // 預設 BO5
  seriesId: string; // 預設 `grid-${teamA}-vs-${teamB}`
  generatedAt: string; // ISO datetime；CLI 用 new Date().toISOString()，測試寫死
}

export type TierFn = (wins: number, games: number) => ProficiencyTier;

// ── check-compliance ────────────────────────────────────
export type ComplianceRule =
  | "forbidden-extension"
  | "forbidden-path"
  | "file-size"
  | "event-keys"
  | "secret"
  | "gitignore";

export interface Violation {
  rule: ComplianceRule;
  path: string; // gitignore 規則填 ".gitignore"
  detail?: string; // 例如缺哪一行、命中哪個鍵名
}

/** 純函式輸入：讓測試不必碰真實 git／檔案系統 */
export interface ComplianceInput {
  files: string[]; // git ls-files 結果，路徑一律正斜線
  readText: (path: string) => string;
  sizeOf: (path: string) => number; // bytes
}
