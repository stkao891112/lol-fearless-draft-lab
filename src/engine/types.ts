// 依 docs/02_PRODUCT_SPECIFICATION.md §2.3（引擎輸出型別）
import type {
  ChampionOverride, FunctionTag, ProficiencyTier, Role, ScoreState, Side,
} from "../data/schema";

export type CoverageBand = "BANKRUPT" | "CRITICAL_1_BAN_RISK" | "THIN" | "HEALTHY";
export type Decision = "PLAY_NOW" | "HOLD_FOR_LATER" | "CONDITIONAL";

export interface PriorityBreakdown {
  M: number; Prof: number; L: number; Fit: number; P: number;
  flexBonus: number; scarcity: number; counterValue: number;
  vol: number | null; perf: number | null; shrunkWR: number | null;
  lowSample: boolean;            // 0 < n < 3
  playerId: string;              // P 取最大值的那位選手
}

export interface EvidenceCard {
  formula: { label: string; value: number; weight?: number }[];     // ① 公式拆解
  pool: { playerHandle: string; rEffBefore: number; rEffAfter: number;
          remaining: { championId: string; tier: ProficiencyTier; wins: number; games: number; lowSample: boolean }[];
          zeroComfortLeft: boolean };                                // ② 選手英雄池衝擊
  coverage: { tag: FunctionTag; before: number; after: number;
              bandBefore: CoverageBand; bandAfter: CoverageBand }[]; // ③ 8 大功能覆蓋
  context: { scoreState: ScoreState; wNow: number; wFuture: number;
             overrides: string[]; ruleFired: string };               // ④ 比分與覆寫
}

export interface EvaluatedChampion {
  championId: string;
  side: Side;
  assignedPlayerId: string;      // TierWeight 最高者；同分取 games 多者；再同分依 TOP>JGL>MID>BOT>SUP
  effectiveTier: ProficiencyTier;
  priority: PriorityBreakdown;
  // 我方（BLUE）專用
  dPool?: number; dFunc?: number; dReveal?: number; dRaw?: number;
  draftDebt?: number; netPickScore?: number; decision?: Decision;
  // 對手（RED）專用
  oppDebtBan?: number; sBottle?: number; sFunc?: number;
  banRank?: number | null;       // 被 BAN_BAIT／IGNORE 排除時為 null
  blastRadius: FunctionTag[];    // 移除此英雄後新增破產的功能
  zeroComfortLeft: boolean;      // §3.4：移除後指派選手已無 SIGNATURE／COMFORT
  flexContention: boolean;
  /** Block 03 由 reasons.ts 填入；Block 02 引擎不產生 */
  reasons?: { headline: string; evidence: EvidenceCard;
             /** 我方專用：headline 採「翻轉 Unlock」模板時為 true（War Room 卡 2 kind=UNLOCK 的依據） */
             unlock?: boolean };
  activeOverride: ChampionOverride;
}

// ── 以下為 docs/02 未明定、Block 02 T0 補定的彙總型別 ─────────

export type CoverageMap = Record<FunctionTag, number>;
export type BandMap = Record<FunctionTag, CoverageBand>;

export interface MatchingResult {
  size: number;                  // MM(T)，0～5
  unmatchedRoles: Role[];        // ROLE GAP 位置（依 TOP>JGL>MID>BOT>SUP 排序）
}

export interface TeamSummary {
  side: Side;
  teamId: string;
  rEff: Record<string /* playerId */, number>;
  coverage: CoverageMap;
  bands: BandMap;
  matching: MatchingResult;
  bottleneckPlayerId: string;    // 我方 = Protect target；對手 = Bottleneck Spotlight
}

export interface BanEntry { championId: string; rank: number; pinned: boolean }
export interface BaitWatchEntry { championId: string; wouldBeRank: number }

export interface EvaluatedSeries {
  scoreState: ScoreState;          // 使用者選的比分（BO3 時為 BO3 比分）
  effectiveScoreState: ScoreState; // BO3 映射後實際查表用的 BO5 比分
  wNow: number;
  wFuture: number;
  blue: TeamSummary;
  red: TeamSummary;
  /** 我方可用英雄（排除 IGNORE），依 netPickScore 由高到低 */
  ourChampions: EvaluatedChampion[];
  /** 對手可用英雄（含 IGNORE／BAN_BAIT，banRank 為 null），依 oppDebtBan 由高到低 */
  oppChampions: EvaluatedChampion[];
  banList: BanEntry[];             // MUST_BAN 釘選置頂，其餘依 §3.6 規則排序
  baitWatch: BaitWatchEntry[];
  /** Block 03 由 reasons.ts 填入：我方 Protect 理由（§4.2 Protect 模板） */
  protect?: ProtectReason;
}

// ── Block 03 T0 補定：理由引擎與 War Room 輸出型別 ─────────

export interface ProtectReason {
  playerId: string;              // 0 Comfort Left 選手優先（§5.6），否則 blue.bottleneckPlayerId
  flexChampionId: string | null; // 瓶頸選手池中同陣營他人也持有、P 最高者；無則 null
  headline: string;
}

export type PickCardKind = "HOLD" | "UNLOCK" | "PLAY" | "BEST_CONDITIONAL";

/** docs/02 §5.3 三張卡的選取結果（純資料，UI 只負責排版） */
export interface WarRoomCards {
  ban: { championId: string; oppDebtBan: number; pinned: boolean;
         blastRadius: FunctionTag[]; zeroComfortPlayerId: string | null; headline: string } | null;
  pick: { kind: PickCardKind; championId: string; draftDebt: number; netPickScore: number;
          playInstead: { championId: string; netPickScore: number } | null; headline: string } | null;
  protect: { playerId: string; rEff: number; flexChampionId: string | null; headline: string };
}
