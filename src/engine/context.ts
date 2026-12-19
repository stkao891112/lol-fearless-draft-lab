// 引擎共用基礎：Avail(T)、有效分層、覆寫解析、指派選手（docs/02 §3.0、§4.1）
// 所有計算模組都以 TeamContext 為輸入；移除某英雄（Ban／選掉）一律用 withoutChampion()。
import type {
  ChampionMeta, ChampionOverride, OverrideMap, ProficiencyTier, Role, SeriesDataset,
  Side, TacticalTag, Team,
} from "../data/schema";
import { ROLE_ORDER, TIER_WEIGHT } from "./constants";

export interface PoolEntry {
  playerId: string;
  handle: string;
  role: Role;
  championId: string;
  baseTier: ProficiencyTier;  // 資料原始分層
  tier: ProficiencyTier;      // 套用 COMFORT／BACKUP 覆寫後的有效分層
  weight: number;             // TIER_WEIGHT[tier]
  wins: number;
  games: number;
  counterValue: number;
}

export interface TeamContext {
  side: Side;
  team: Team;
  meta: ReadonlyMap<string, ChampionMeta>;
  /** 本陣營每隻英雄解析後的覆寫（缺值時已補資料預設） */
  overrides: Readonly<Record<string, ChampionOverride>>;
  /** 只含 Avail(T) 的池項目（已排除鎖定、本場 Ban、我方 IGNORE） */
  entries: readonly PoolEntry[];
}

const EMPTY_OVERRIDE: ChampionOverride = { status: null, tags: [] };

/** §4.1：同陣營持有者的 defaultTacticalTags 取聯集、counterHint 取第一個非空值 */
export function buildDefaultOverrides(dataset: SeriesDataset): OverrideMap {
  const out: OverrideMap = { BLUE: {}, RED: {} };
  for (const team of [dataset.ourTeam, dataset.opponent]) {
    const map = out[team.side];
    for (const player of team.players) {
      for (const item of player.pool) {
        const prev = map[item.championId] ?? { status: null, tags: [] };
        const tags = [...prev.tags];
        for (const t of item.defaultTacticalTags) if (!tags.includes(t)) tags.push(t);
        const next: ChampionOverride = { status: null, tags };
        const hint = prev.counterHint ?? (item.counterHint ? item.counterHint : undefined);
        if (hint !== undefined) next.counterHint = hint;
        map[item.championId] = next;
      }
    }
  }
  return out;
}

/** 使用者覆寫優先；沒有 key 的英雄退回資料預設 */
export function resolveOverrides(dataset: SeriesDataset, overrides: Partial<OverrideMap> | undefined): OverrideMap {
  const defaults = buildDefaultOverrides(dataset);
  return {
    BLUE: { ...defaults.BLUE, ...(overrides?.BLUE ?? {}) },
    RED: { ...defaults.RED, ...(overrides?.RED ?? {}) },
  };
}

/** 已完成場次雙方鎖定的英雄（Fearless） */
export function lockedChampionIds(dataset: SeriesDataset): Set<string> {
  return new Set(dataset.completedGames.flatMap(g => [...g.bluePicks, ...g.redPicks]));
}

function effectiveTier(base: ProficiencyTier, ov: ChampionOverride): ProficiencyTier {
  if (ov.status === "COMFORT") return "COMFORT";
  if (ov.status === "BACKUP") return "BACKUP";
  return base;
}

export function buildTeamContext(dataset: SeriesDataset, side: Side, overrides: OverrideMap): TeamContext {
  const team = side === "BLUE" ? dataset.ourTeam : dataset.opponent;
  const sideOverrides = overrides[side];
  const locked = lockedChampionIds(dataset);
  const banned = new Set(dataset.currentBans);
  const entries: PoolEntry[] = [];
  for (const player of team.players) {
    for (const item of player.pool) {
      const id = item.championId;
      if (locked.has(id) || banned.has(id)) continue;
      const ov = sideOverrides[id] ?? EMPTY_OVERRIDE;
      // 我方 IGNORE：移出 R_eff／覆蓋／推薦；對手 IGNORE 只影響 Ban 清單（覆蓋照算）
      if (side === "BLUE" && ov.status === "IGNORE") continue;
      const tier = effectiveTier(item.tier, ov);
      entries.push({
        playerId: player.id, handle: player.handle, role: player.role,
        championId: id, baseTier: item.tier, tier, weight: TIER_WEIGHT[tier],
        wins: item.wins, games: item.games, counterValue: item.counterValue,
      });
    }
  }
  return {
    side, team,
    meta: new Map(dataset.champions.map(c => [c.id, c])),
    overrides: sideOverrides,
    entries,
  };
}

/** 回傳移除某英雄（被 Ban 或本場用掉）後的 context，不改動原物件 */
export function withoutChampion(ctx: TeamContext, championId: string): TeamContext {
  return { ...ctx, entries: ctx.entries.filter(e => e.championId !== championId) };
}

/** Distinct(Avail(T))，依首次出現順序 */
export function availableChampionIds(ctx: TeamContext): string[] {
  return [...new Set(ctx.entries.map(e => e.championId))];
}

export function entriesForChampion(ctx: TeamContext, championId: string): PoolEntry[] {
  return ctx.entries.filter(e => e.championId === championId);
}

export function entriesForPlayer(ctx: TeamContext, playerId: string): PoolEntry[] {
  return ctx.entries.filter(e => e.playerId === playerId);
}

const roleIndex = (r: Role): number => ROLE_ORDER.indexOf(r);

/** §3.0 指派選手：TierWeight 最高 → games 多 → 位置順序 */
export function assignedEntry(ctx: TeamContext, championId: string): PoolEntry | undefined {
  const holders = entriesForChampion(ctx, championId);
  return [...holders].sort((a, b) =>
    b.weight - a.weight || b.games - a.games || roleIndex(a.role) - roleIndex(b.role),
  )[0];
}

export function getMeta(ctx: TeamContext, championId: string): ChampionMeta {
  const m = ctx.meta.get(championId);
  if (!m) throw new Error(`未知英雄 id：${championId}`);
  return m;
}

export function getOverride(ctx: TeamContext, championId: string): ChampionOverride {
  return ctx.overrides[championId] ?? EMPTY_OVERRIDE;
}

export function hasTacticalTag(ctx: TeamContext, championId: string, tag: TacticalTag): boolean {
  return getOverride(ctx, championId).tags.includes(tag);
}
