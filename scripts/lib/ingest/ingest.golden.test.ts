// Block 07 T0 黃金測試（主管撰寫，員工不可改期望值；可另開檔案補測試）
import { describe, expect, it } from "vitest";
import { SeriesDatasetSchema, type Role } from "../../../src/data/schema.ts";
import type { ChampionTagsFile, IngestOptions, RawGameLine, RawTeamLine } from "../types.ts";
import { aggregateGames, assignTier } from "./aggregate.ts";
import { parseGameLine } from "./parse.ts";

const ROLES: Role[] = ["TOP", "JGL", "MID", "BOT", "SUP"];

function team(id: string, champs: string[], won: boolean, bans: string[] = []): RawTeamLine {
  return {
    id, name: id.toUpperCase() + " Team", tag: id.toUpperCase().slice(0, 3), won, bans,
    players: ROLES.map((role, i) => ({ id: `${id}-${role.toLowerCase()}`, handle: `${id}${i}`, role, championId: champs[i]! })),
  };
}
function game(seriesId: string, n: number, date: string, a: RawTeamLine, b: RawTeamLine): RawGameLine {
  return { seriesId, gameNumber: n, startedAt: `${date}T10:00:00.000Z`, teams: [a, b] };
}

const A = ["Aatrox", "LeeSin", "Azir", "Jinx", "Leona"];
const B = ["Ornn", "Vi", "Ahri", "Ezreal", "Nautilus"];
const C = ["Gnar", "Sejuani", "Orianna", "Kaisa", "Rakan"];
const ALL = [...A, ...B, ...C, "Hwei", "Poppy"];
const TAGS: ChampionTagsFile = Object.fromEntries(
  ALL.map((id, i) => [id, { name: id, primaryTags: ["ENGAGE"], secondaryTags: [], counterValue: (i % 10) / 10 }]),
);
const OPTS: IngestOptions = {
  teamA: "smb", teamB: "apx", format: "BO5", seriesId: "grid-smb-vs-apx", generatedAt: "2026-12-19T00:00:00.000Z",
};

// 4 場：smb 打 apx 兩場、smb 打 xyz 一場、apx 打 xyz 一場（舊日期）
const GAMES: RawGameLine[] = [
  game("s1", 1, "2026-06-10", team("smb", A, true, ["Hwei"]), team("apx", B, false, ["Poppy"])),
  game("s1", 2, "2026-06-10", team("apx", B, true, ["Hwei"]), team("smb", A, false)),
  game("s2", 1, "2026-07-01", team("smb", A, true), team("xyz", C, false, ["Hwei"])),
  game("s3", 1, "2026-05-01", team("apx", B, false), team("xyz", C, true)),
];

describe("assignTier（docs/02 §6.1-3，WR_shrunk=(w+2.5)/(n+5)）", () => {
  it.each([
    [6, 8, "SIGNATURE"], // 8.5/13 = 0.654
    [5, 8, "COMFORT"], // 7.5/13 = 0.577 < 0.60
    [7, 7, "COMFORT"], // games 7 < 8
    [13, 20, "SIGNATURE"], // 15.5/25 = 0.62
    [12, 20, "COMFORT"], // 14.5/25 = 0.58
    [3, 3, "COMFORT"],
    [0, 3, "COMFORT"],
    [2, 2, "BACKUP"],
    [0, 0, "BACKUP"],
  ] as const)("w=%i n=%i → %s", (w, n, tier) => {
    expect(assignTier(w, n)).toBe(tier);
  });
});

describe("aggregateGames 黃金值", () => {
  const ds = aggregateGames(GAMES, TAGS, OPTS);

  it("通過 SeriesDatasetSchema，source=GRID_SUMMARY，A→BLUE、B→RED", () => {
    expect(SeriesDatasetSchema.safeParse(ds).success).toBe(true);
    expect(ds.source).toBe("GRID_SUMMARY");
    expect(ds.schemaVersion).toBe(1);
    expect(ds.format).toBe("BO5");
    expect(ds.seriesId).toBe("grid-smb-vs-apx");
    expect(ds.generatedAt).toBe("2026-12-19T00:00:00.000Z");
    expect(ds.ourTeam).toMatchObject({ id: "smb", side: "BLUE", name: "SMB Team", tag: "SMB" });
    expect(ds.opponent).toMatchObject({ id: "apx", side: "RED" });
    expect(ds.completedGames).toEqual([]);
    expect(ds.currentBans).toEqual([]);
  });

  it("選手依 TOP,JGL,MID,BOT,SUP 排序；wins/games 跨對手累計（含非 A-B 對戰）", () => {
    expect(ds.ourTeam.players.map((p) => p.role)).toEqual(ROLES);
    const smbMid = ds.ourTeam.players[2]!;
    expect(smbMid.pool).toEqual([
      { championId: "Azir", tier: "COMFORT", wins: 2, games: 3, counterValue: TAGS.Azir!.counterValue, defaultTacticalTags: [] },
    ]);
    const apxTop = ds.opponent.players[0]!;
    expect(apxTop.pool[0]).toMatchObject({ championId: "Ornn", wins: 1, games: 3, tier: "COMFORT" });
  });

  it("pickRate／banRate 以納入場次總數為分母（4 場）", () => {
    const byId = Object.fromEntries(ds.champions.map((c) => [c.id, c]));
    expect(byId.Azir!.pickRate).toBeCloseTo(3 / 4, 10);
    expect(byId.Gnar!.pickRate).toBeCloseTo(2 / 4, 10);
    expect(byId.Hwei!.pickRate).toBe(0);
    expect(byId.Hwei!.banRate).toBeCloseTo(3 / 4, 10);
    expect(byId.Poppy!.banRate).toBeCloseTo(1 / 4, 10);
  });

  it("champions 為所有出現過（pick 或 ban）的英雄，依 id 排序，標籤取自 champion-tags", () => {
    const ids = ds.champions.map((c) => c.id);
    expect(ids).toEqual([...ALL].sort());
    expect(ds.champions.find((c) => c.id === "Leona")).toMatchObject({ name: "Leona", primaryTags: ["ENGAGE"], secondaryTags: [] });
  });

  it("輸出不含逐事件／時間欄位", () => {
    const json = JSON.stringify(ds);
    for (const k of ["startedAt", "events", "sequenceNumber", "occurredAt", "seriesState", "position"])
      expect(json).not.toContain(`"${k}"`);
  });

  it("--since 以日期比較：2026-06-10 起只剩 3 場", () => {
    const d = aggregateGames(GAMES, TAGS, { ...OPTS, since: "2026-06-10" });
    const byId = Object.fromEntries(d.champions.map((c) => [c.id, c]));
    expect(byId.Azir!.pickRate).toBeCloseTo(3 / 3, 10);
    expect(d.opponent.players[0]!.pool[0]).toMatchObject({ championId: "Ornn", wins: 1, games: 2 });
  });

  it("同 seriesId+gameNumber 重複出現只算一次", () => {
    const d = aggregateGames([...GAMES, GAMES[0]!], TAGS, OPTS);
    expect(d.ourTeam.players[2]!.pool[0]).toMatchObject({ wins: 2, games: 3 });
  });

  it("BO3 格式照傳", () => {
    expect(aggregateGames(GAMES, TAGS, { ...OPTS, format: "BO3" }).format).toBe("BO3");
  });

  it("錯誤：英雄缺標籤（訊息列出缺的 id）、找不到隊伍、空場次", () => {
    const { Hwei: _omit, ...noHwei } = TAGS;
    void _omit;
    expect(() => aggregateGames(GAMES, noHwei, OPTS)).toThrow(/Hwei/);
    expect(() => aggregateGames(GAMES, TAGS, { ...OPTS, teamB: "nope" })).toThrow(/nope/);
    expect(() => aggregateGames([], TAGS, OPTS)).toThrow();
  });
});

describe("parseGameLine", () => {
  it("空白行 → null", () => {
    expect(parseGameLine("   ", 3)).toBeNull();
  });
  it("丟棄合約外欄位", () => {
    const raw = { ...GAMES[0]!, events: [{ occurredAt: "x" }], teams: GAMES[0]!.teams.map((t) => ({ ...t, gold: 1, players: t.players.map((p) => ({ ...p, position: { x: 1 } })) })) };
    const g = parseGameLine(JSON.stringify(raw), 1)!;
    expect(g).toEqual(GAMES[0]);
  });
  it("壞 JSON／缺欄位 → 錯誤訊息含行號", () => {
    expect(() => parseGameLine("{bad", 7)).toThrow(/line 7/);
    expect(() => parseGameLine(JSON.stringify({ seriesId: "x" }), 9)).toThrow(/line 9/);
  });
});
