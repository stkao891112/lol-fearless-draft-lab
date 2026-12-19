// 依 docs/02_PRODUCT_SPECIFICATION.md §2.2 實作
import { z } from "zod";

// ── 列舉 ────────────────────────────────────────────────
export const RoleSchema = z.enum(["TOP", "JGL", "MID", "BOT", "SUP"]);
export type Role = z.infer<typeof RoleSchema>;

export const FunctionTagSchema = z.enum([
  "ENGAGE", "FRONTLINE", "AP_DAMAGE", "AD_DAMAGE",
  "SCALING", "PEEL", "PICK", "LANE_PRESSURE",
]);
export type FunctionTag = z.infer<typeof FunctionTagSchema>;
// UI 顯示名：Engage, Frontline, AP Damage, AD Damage, Scaling, Peel, Pick, Lane Pressure

export const ProficiencyTierSchema = z.enum(["SIGNATURE", "COMFORT", "BACKUP"]);
export type ProficiencyTier = z.infer<typeof ProficiencyTierSchema>;
// UI 顯示名：Signature/Ace, Comfort, Backup

export const OverrideStatusSchema = z.enum(["MUST_BAN", "COMFORT", "BACKUP", "IGNORE"]); // 組 A：互斥
export type OverrideStatus = z.infer<typeof OverrideStatusSchema>;

export const TacticalTagSchema = z.enum(["REVEAL_COST", "BAN_BAIT", "DRAFT_INSURANCE"]); // 組 B：可複選
export type TacticalTag = z.infer<typeof TacticalTagSchema>;

export const SideSchema = z.enum(["BLUE", "RED"]); // BLUE = 我方（Our Team），RED = 對手
export type Side = z.infer<typeof SideSchema>;

export const ScoreStateSchema = z.enum(["0:0","1:0","0:1","2:0","1:1","0:2","2:1","1:2","2:2"]);
export type ScoreState = z.infer<typeof ScoreStateSchema>; // 永遠是「我方:對手」

export const SeriesFormatSchema = z.enum(["BO5", "BO3"]);
export type SeriesFormat = z.infer<typeof SeriesFormatSchema>;

// ── 英雄靜態資料（全賽區 Meta） ──────────────────────────
export const ChampionMetaSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9]+$/),       // Data Dragon key，例如 "Leona", "JarvanIV", "KSante"
  name: z.string().min(1),                       // 顯示名，例如 "Jarvan IV", "K'Sante"
  pickRate: z.number().min(0).max(1),            // 全賽區（ingest 期間）出場率
  banRate: z.number().min(0).max(1),
  primaryTags: z.array(FunctionTagSchema).min(1).max(3),
  secondaryTags: z.array(FunctionTagSchema).max(3).default([]),
}).refine(c => c.primaryTags.every(t => !c.secondaryTags.includes(t)),
  { message: "primaryTags 與 secondaryTags 不可重疊" })
  .refine(c => new Set(c.primaryTags).size === c.primaryTags.length && new Set(c.secondaryTags).size === c.secondaryTags.length,
  { message: "primaryTags／secondaryTags 不可有重複元素" });
export type ChampionMeta = z.infer<typeof ChampionMetaSchema>;

// ── 選手英雄池項目 ───────────────────────────────────────
export const PlayerChampionPoolItemSchema = z.object({
  championId: z.string(),
  tier: ProficiencyTierSchema,
  wins: z.number().int().min(0),
  games: z.number().int().min(0),
  counterValue: z.number().min(0).max(1),        // 對對手剩餘池的康特價值（ingest 或分析師給定）
  defaultTacticalTags: z.array(TacticalTagSchema).default([]),
  counterHint: z.string().max(80).optional(), // Ban Bait 反制提示（例："Poppy"）
}).refine(p => p.wins <= p.games, { message: "wins 不可大於 games" });
export type PlayerChampionPoolItem = z.infer<typeof PlayerChampionPoolItemSchema>;

export const PlayerSchema = z.object({
  id: z.string(),
  handle: z.string(),                            // 例如 "Soren"
  role: RoleSchema,
  pool: z.array(PlayerChampionPoolItemSchema).min(1),
});
export type Player = z.infer<typeof PlayerSchema>;

export const TeamSchema = z.object({
  id: z.string(), name: z.string(), tag: z.string().max(4),
  side: SideSchema,
  players: z.array(PlayerSchema).length(5),
}).refine(t => new Set(t.players.map(p => p.role)).size === 5, { message: "五個位置必須各一人" });
export type Team = z.infer<typeof TeamSchema>;

// ── 已完成場次 ───────────────────────────────────────────
export const GameDraftRecordSchema = z.object({
  gameNumber: z.number().int().min(1).max(5),
  winner: SideSchema,
  bluePicks: z.array(z.string()).length(5),      // 依 TOP, JGL, MID, BOT, SUP 順序
  redPicks: z.array(z.string()).length(5),
  bans: z.array(z.string()).max(10).default([]), // 該場 Ban（Fearless 下不鎖死，僅記錄）
});
export type GameDraftRecord = z.infer<typeof GameDraftRecordSchema>;

// ── 整個資料集 ───────────────────────────────────────────
export const SeriesDatasetSchema = z.object({
  schemaVersion: z.literal(1),
  seriesId: z.string(),
  format: SeriesFormatSchema,
  source: z.enum(["DEMO_FICTIONAL", "GRID_SUMMARY"]),
  generatedAt: z.string().datetime(),
  ourTeam: TeamSchema,                           // 固定顯示於左側（藍）
  opponent: TeamSchema,                          // 固定顯示於右側（紅）
  champions: z.array(ChampionMetaSchema).min(1),
  completedGames: z.array(GameDraftRecordSchema).max(4),
  currentBans: z.array(z.string()).max(10).default([]), // 本場（Game N）已確定的 Ban
}).superRefine((d, ctx) => {
  if (d.ourTeam.side !== "BLUE" || d.opponent.side !== "RED")
    ctx.addIssue({ code: "custom", message: "ourTeam.side 必須為 BLUE、opponent.side 必須為 RED" });
  const locked = d.completedGames.flatMap(g => [...g.bluePicks, ...g.redPicks]);
  if (new Set(locked).size !== locked.length)
    ctx.addIssue({ code: "custom", message: "Fearless 違規：已完成場次出現重複英雄" });
  const known = new Set(d.champions.map(c => c.id));
  for (const id of [...locked, ...d.currentBans,
    ...[d.ourTeam, d.opponent].flatMap(t => t.players.flatMap(p => p.pool.map(i => i.championId)))])
    if (!known.has(id)) ctx.addIssue({ code: "custom", message: `未知英雄 id：${id}` });
});
export type SeriesDataset = z.infer<typeof SeriesDatasetSchema>;

// ── 覆寫狀態（存 localStorage） ─────────────────────────
export const ChampionOverrideSchema = z.object({
  status: OverrideStatusSchema.nullable().default(null),
  tags: z.array(TacticalTagSchema).default([]),
  counterHint: z.string().max(80).optional(),
});
export type ChampionOverride = z.infer<typeof ChampionOverrideSchema>;
export type OverrideMap = Record<Side, Record<string /* championId */, ChampionOverride>>;
