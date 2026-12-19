// Zustand Store 介面（docs/02 §7）＋ Block 03 T0 補定（toasts、isImported、工廠函式）
// T0 介面合約：實作者（T3）不得更改本檔。
import type {
  OverrideMap, OverrideStatus, ScoreState, SeriesDataset, Side, TacticalTag,
} from "../data/schema";

export type View = "MAIN" | "WAR_ROOM" | "PREP";

export interface Toast {
  id: number;                     // 單調遞增，store 內計數
  message: string;
  kind: "info" | "warning";
}

export interface DraftState {
  dataset: SeriesDataset;
  scoreState: ScoreState;         // 預設 "2:1"
  overrides: OverrideMap;         // 預設 buildDefaultOverrides(dataset)
  view: View;                     // 預設 "MAIN"
  selectedChampion: { side: Side; championId: string } | null;
  compare: { a: string | null; b: string | null; kind: "PICK" | "BAN" };
  /** true = dataset 來自 importDataset（才需要持久化 dataset） */
  isImported: boolean;
  toasts: Toast[];
  // actions
  setScore(s: ScoreState): void;
  /** §4.1：MUST_BAN 只限 RED；設 MUST_BAN 時移除 BAN_BAIT（並 toast）。不允許的陣營 → 不變更 */
  setStatus(side: Side, championId: string, status: OverrideStatus | null): void;
  /** §4.1：REVEAL_COST／DRAFT_INSURANCE 只限 BLUE，BAN_BAIT 只限 RED；開 BAN_BAIT 時清 MUST_BAN（並 toast） */
  toggleTag(side: Side, championId: string, tag: TacticalTag): void;
  importDataset(json: unknown): { ok: true } | { ok: false; issues: string[] };
  resetDemo(): void;
  setView(v: View): void;
  /** Block 05 T0：開／關 Evidence Card（null = 關閉）。不持久化 */
  selectChampion(sel: { side: Side; championId: string } | null): void;
  dismissToast(id: number): void;
}

export const PERSIST_KEY = "fdl:v1";

/** 只持久化這些欄位；dataset 僅在 isImported 時寫入 */
export interface PersistedState {
  scoreState: ScoreState;
  overrides: OverrideMap;
  view: View;
  isImported: boolean;
  dataset?: SeriesDataset;
}

export const TOAST_TEXT = {
  banBaitClearedMustBan: "Ban Bait cleared Must Ban",
  mustBanClearedBanBait: "Must Ban cleared Ban Bait",
  storageReset: "Saved state was invalid and has been reset.",
} as const;
