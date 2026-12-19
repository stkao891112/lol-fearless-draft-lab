// Neon 審查回歸測試（Block 07）
import { describe, expect, it } from "vitest";
import type { Role } from "../../../src/data/schema.ts";
import type { ChampionTagsFile, RawTeamLine } from "../types.ts";
import { aggregateGames } from "./aggregate.ts";
import { parseGameLine } from "./parse.ts";

const ROLES: Role[] = ["TOP", "JGL", "MID", "BOT", "SUP"];
const t = (id: string, ids: string[], champs: string[], name = id): RawTeamLine => ({
  id, name, tag: id.slice(0, 3).toUpperCase(), won: true, bans: [],
  players: ROLES.map((role, i) => ({ id: ids[i]!, handle: ids[i]!, role, championId: champs[i]! })),
});
const C1 = ["A1", "A2", "A3", "A4", "A5"], C2 = ["B1", "B2", "B3", "B4", "B5"];
const TAGS: ChampionTagsFile = Object.fromEntries([...C1, ...C2].map((c) => [c, { name: c, primaryTags: ["ENGAGE"], secondaryTags: [], counterValue: 0.5 }]));
const OPTS = { teamA: "aaa", teamB: "bbb", format: "BO5" as const, seriesId: "x", generatedAt: "2026-12-19T00:00:00.000Z" };
const line = (startedAt: string, a: RawTeamLine, n = 1) => JSON.stringify({ seriesId: startedAt, gameNumber: n, startedAt, teams: [a, t("bbb", ["b1", "b2", "b3", "b4", "b5"], C2)] });

describe("審查修正", () => {
  it("startedAt 非 ISO → 錯誤；含時區 offset 正規化為 UTC", () => {
    expect(() => parseGameLine(line("2026/05/01", t("aaa", ["a1", "a2", "a3", "a4", "a5"], C1)), 4)).toThrow(/line 4/);
    expect(parseGameLine(line("2026-06-10T11:00:00-05:00", t("aaa", ["a1", "a2", "a3", "a4", "a5"], C1)), 1)!.startedAt).toBe("2026-06-10T16:00:00.000Z");
  });
  it("最新隊名依實際時間（跨時區）", () => {
    const g = [
      parseGameLine(line("2026-06-10T12:00:00Z", t("aaa", ["a1", "a2", "a3", "a4", "a5"], C1, "OLD")), 1)!,
      parseGameLine(line("2026-06-10T11:00:00-05:00", t("aaa", ["a1", "a2", "a3", "a4", "a5"], C1, "NEW")), 2)!,
    ];
    expect(aggregateGames(g, TAGS, OPTS).ourTeam.name).toBe("NEW");
  });
  it("同一選手不會同時佔兩個位置", () => {
    const g = [
      parseGameLine(line("2026-06-01T00:00:00Z", t("aaa", ["flex", "j1", "m1", "b1x", "s1"], C1)), 1)!,
      parseGameLine(line("2026-06-02T00:00:00Z", t("aaa", ["zt", "flex", "m1", "b1x", "s1"], C1)), 2)!,
    ];
    const ids = aggregateGames(g, TAGS, OPTS).ourTeam.players.map((p) => p.id);
    expect(new Set(ids).size).toBe(5);
    expect(ids.slice(0, 2)).toEqual(["flex", "j1"]);
  });
});
