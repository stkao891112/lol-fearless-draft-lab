// 場次 → SeriesDataset（未驗證；CLI 再 SeriesDatasetSchema.parse）
import { SHRINK_PRIOR_GAMES, SHRINK_PRIOR_WINS } from "../../../src/engine/constants.ts";
import type { PlayerChampionPoolItem, ProficiencyTier, Role, SeriesDataset, Side, Team } from "../../../src/data/schema.ts";
import type { ChampionTagsFile, IngestOptions, RawGameLine, RawPlayerLine, RawTeamLine } from "../types.ts";

const ROLES: Role[] = ["TOP", "JGL", "MID", "BOT", "SUP"];
const EPS = 1e-9;

/** docs/02 §6.1-3：games ≥ 8 且 WR_shrunk ≥ 0.60 → SIGNATURE；games ≥ 3 → COMFORT；其餘 BACKUP */
export function assignTier(wins: number, games: number): ProficiencyTier {
  const shrunk = (wins + SHRINK_PRIOR_WINS) / (games + SHRINK_PRIOR_GAMES);
  if (games >= 8 && shrunk >= 0.6 - EPS) return "SIGNATURE";
  if (games >= 3) return "COMFORT";
  return "BACKUP";
}

const byStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function selectGames(games: RawGameLine[], since: string | undefined): RawGameLine[] {
  const seen = new Set<string>();
  const out: RawGameLine[] = [];
  for (const g of games) {
    if (since !== undefined && g.startedAt.slice(0, 10) < since) continue;
    const key = `${g.seriesId}#${g.gameNumber}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(g);
  }
  return out;
}

function buildTeam(teamId: string, side: Side, games: RawGameLine[], tags: ChampionTagsFile): Team {
  const rows: { game: RawGameLine; team: RawTeamLine }[] = [];
  for (const g of games) for (const t of g.teams) if (t.id === teamId) rows.push({ game: g, team: t });
  if (rows.length === 0) throw new Error(`team not found in input: ${teamId}`);
  rows.sort((a, b) => byStr(a.game.startedAt, b.game.startedAt));
  const latest = rows[rows.length - 1]!.team;
  if (latest.tag.length > 4) throw new Error(`team ${teamId}: tag "${latest.tag}" exceeds 4 characters`);

  // 該隊每個位置出場最多的選手
  const chosen = new Set<string>();
  const players = ROLES.map((role) => {
    const count = new Map<string, number>();
    for (const r of rows) for (const p of r.team.players)
      if (p.role === role && !chosen.has(p.id)) count.set(p.id, (count.get(p.id) ?? 0) + 1);
    const ranked = [...count.entries()].sort((a, b) => b[1] - a[1] || byStr(a[0], b[0]));
    const pick = ranked[0];
    if (pick === undefined) throw new Error(`team ${teamId}: no player for role ${role}`);
    chosen.add(pick[0]);
    return { role, playerId: pick[0] };
  });

  // 選手池：該選手在所有納入場次（不論隊伍、對手）
  const appearances = (playerId: string) => {
    const out: { p: RawPlayerLine; won: boolean; at: string }[] = [];
    for (const g of games) for (const t of g.teams) for (const p of t.players)
      if (p.id === playerId) out.push({ p, won: t.won, at: g.startedAt });
    return out.sort((a, b) => byStr(a.at, b.at));
  };

  return {
    id: teamId, name: latest.name, tag: latest.tag, side,
    players: players.map(({ role, playerId }) => {
      const apps = appearances(playerId);
      const stats = new Map<string, { wins: number; games: number }>();
      for (const a of apps) {
        const s = stats.get(a.p.championId) ?? { wins: 0, games: 0 };
        s.games += 1;
        if (a.won) s.wins += 1;
        stats.set(a.p.championId, s);
      }
      const pool: PlayerChampionPoolItem[] = [...stats.entries()]
        .sort((a, b) => b[1].games - a[1].games || byStr(a[0], b[0]))
        .map(([championId, s]) => ({
          championId, tier: assignTier(s.wins, s.games), wins: s.wins, games: s.games,
          counterValue: tags[championId]?.counterValue ?? 0, defaultTacticalTags: [],
        }));
      return { id: playerId, handle: apps[apps.length - 1]!.p.handle, role, pool };
    }),
  };
}

export function aggregateGames(games: RawGameLine[], tags: ChampionTagsFile, opts: IngestOptions): SeriesDataset {
  const used = selectGames(games, opts.since);
  if (used.length === 0) throw new Error("no games left after filtering");
  const total = used.length;

  const picked = new Map<string, number>();
  const banned = new Map<string, number>();
  for (const g of used) {
    const p = new Set(g.teams.flatMap((t) => t.players.map((x) => x.championId)));
    const b = new Set(g.teams.flatMap((t) => t.bans));
    for (const c of p) picked.set(c, (picked.get(c) ?? 0) + 1);
    for (const c of b) banned.set(c, (banned.get(c) ?? 0) + 1);
  }
  const ids = [...new Set([...picked.keys(), ...banned.keys()])].sort(byStr);
  const missing = ids.filter((id) => tags[id] === undefined);
  if (missing.length > 0) throw new Error(`champion-tags.json missing: ${missing.join(", ")}`);

  return {
    schemaVersion: 1,
    seriesId: opts.seriesId,
    format: opts.format,
    source: "GRID_SUMMARY",
    generatedAt: opts.generatedAt,
    ourTeam: buildTeam(opts.teamA, "BLUE", used, tags),
    opponent: buildTeam(opts.teamB, "RED", used, tags),
    champions: ids.map((id) => {
      const t = tags[id]!;
      return {
        id, name: t.name,
        pickRate: (picked.get(id) ?? 0) / total, banRate: (banned.get(id) ?? 0) / total,
        primaryTags: [...t.primaryTags], secondaryTags: [...t.secondaryTags],
      };
    }),
    completedGames: [],
    currentBans: [],
  };
}
