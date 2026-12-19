import { describe, it, expect } from "vitest";
import {
  ChampionMetaSchema,
  ChampionOverrideSchema,
  GameDraftRecordSchema,
  PlayerChampionPoolItemSchema,
  ScoreStateSchema,
  SeriesDatasetSchema,
  TeamSchema,
  type Role,
} from "./schema";

const ROLES: Role[] = ["TOP", "JGL", "MID", "BOT", "SUP"];

const champ = (id: string) => ({
  id,
  name: id,
  pickRate: 0.1,
  banRate: 0.05,
  primaryTags: ["ENGAGE"],
});

const team = (prefix: string, side: "BLUE" | "RED") => ({
  id: `${prefix}-team`,
  name: `${prefix} Team`,
  tag: prefix.toUpperCase().slice(0, 4),
  side,
  players: ROLES.map((role, i) => ({
    id: `${prefix}${i}`,
    handle: `${prefix}${role}`,
    role,
    pool: [
      { championId: `${prefix}C${i}`, tier: "SIGNATURE", wins: 3, games: 5, counterValue: 0.5 },
    ],
  })),
});

const allIds = [...ROLES.map((_, i) => `aC${i}`), ...ROLES.map((_, i) => `bC${i}`), "X1", "X2"];

const dataset = (overrides: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  seriesId: "s1",
  format: "BO5",
  source: "DEMO_FICTIONAL",
  generatedAt: "2026-12-19T00:00:00Z",
  ourTeam: team("a", "BLUE"),
  opponent: team("b", "RED"),
  champions: allIds.map(champ),
  completedGames: [],
  ...overrides,
});

describe("ChampionMetaSchema", () => {
  it("接受合法資料並補上 secondaryTags 預設值", () => {
    const r = ChampionMetaSchema.parse(champ("JarvanIV"));
    expect(r.secondaryTags).toEqual([]);
  });
  it("拒絕含非英數字元的 id", () => {
    expect(ChampionMetaSchema.safeParse(champ("K'Sante")).success).toBe(false);
  });
  it("拒絕 pickRate 超出 [0,1]", () => {
    expect(ChampionMetaSchema.safeParse({ ...champ("A"), pickRate: 1.1 }).success).toBe(false);
  });
  it("primaryTags 需 1~3 個", () => {
    expect(ChampionMetaSchema.safeParse({ ...champ("A"), primaryTags: [] }).success).toBe(false);
    expect(
      ChampionMetaSchema.safeParse({
        ...champ("A"),
        primaryTags: ["ENGAGE", "PEEL", "PICK", "SCALING"],
      }).success,
    ).toBe(false);
  });
  it("拒絕 primary 與 secondary 重疊", () => {
    expect(
      ChampionMetaSchema.safeParse({ ...champ("A"), secondaryTags: ["ENGAGE"] }).success,
    ).toBe(false);
  });
});

describe("PlayerChampionPoolItemSchema", () => {
  const base = { championId: "A", tier: "COMFORT", wins: 2, games: 2, counterValue: 0 };
  it("接受 wins === games 並補上 defaultTacticalTags", () => {
    expect(PlayerChampionPoolItemSchema.parse(base).defaultTacticalTags).toEqual([]);
  });
  it("拒絕 wins > games", () => {
    expect(PlayerChampionPoolItemSchema.safeParse({ ...base, wins: 3 }).success).toBe(false);
  });
  it("拒絕非整數或負數場次", () => {
    expect(PlayerChampionPoolItemSchema.safeParse({ ...base, games: 2.5 }).success).toBe(false);
    expect(PlayerChampionPoolItemSchema.safeParse({ ...base, wins: -1 }).success).toBe(false);
  });
  it("counterHint 上限 80 字", () => {
    expect(
      PlayerChampionPoolItemSchema.safeParse({ ...base, counterHint: "x".repeat(81) }).success,
    ).toBe(false);
  });
});

describe("TeamSchema", () => {
  it("接受五個不同位置", () => {
    expect(TeamSchema.safeParse(team("a", "BLUE")).success).toBe(true);
  });
  it("拒絕位置重複", () => {
    const t = team("a", "BLUE");
    t.players[1] = { ...t.players[1]!, role: "TOP" };
    expect(TeamSchema.safeParse(t).success).toBe(false);
  });
  it("拒絕人數不為 5 與 tag 超過 4 字", () => {
    const t = team("a", "BLUE");
    expect(TeamSchema.safeParse({ ...t, players: t.players.slice(0, 4) }).success).toBe(false);
    expect(TeamSchema.safeParse({ ...t, tag: "ABCDE" }).success).toBe(false);
  });
});

describe("GameDraftRecordSchema", () => {
  const g = { gameNumber: 1, winner: "BLUE", bluePicks: ["a", "b", "c", "d", "e"], redPicks: ["f", "g", "h", "i", "j"] };
  it("接受合法場次並補上 bans", () => {
    expect(GameDraftRecordSchema.parse(g).bans).toEqual([]);
  });
  it("拒絕 gameNumber 超出 1~5 與 picks 數量錯誤", () => {
    expect(GameDraftRecordSchema.safeParse({ ...g, gameNumber: 6 }).success).toBe(false);
    expect(GameDraftRecordSchema.safeParse({ ...g, bluePicks: ["a"] }).success).toBe(false);
  });
});

describe("ScoreStateSchema", () => {
  it("只接受 9 種 BO5 比分", () => {
    expect(ScoreStateSchema.options).toHaveLength(9);
    expect(ScoreStateSchema.safeParse("3:0").success).toBe(false);
  });
});

describe("SeriesDatasetSchema", () => {
  const game = (n: number, blue: string[], red: string[]) => ({
    gameNumber: n, winner: "BLUE", bluePicks: blue, redPicks: red,
  });
  const blue = ROLES.map((_, i) => `aC${i}`);
  const red = ROLES.map((_, i) => `bC${i}`);

  it("接受合法資料集並補上 currentBans", () => {
    const r = SeriesDatasetSchema.parse(dataset({ completedGames: [game(1, blue, red)] }));
    expect(r.currentBans).toEqual([]);
  });
  it("Fearless 違規：已完成場次重複英雄", () => {
    const r = SeriesDatasetSchema.safeParse(
      dataset({ completedGames: [game(1, blue, red), game(2, blue, red)] }),
    );
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some(i => i.message.includes("Fearless"))).toBe(true);
  });
  it("拒絕未知英雄 id（currentBans）", () => {
    const r = SeriesDatasetSchema.safeParse(dataset({ currentBans: ["Ghost"] }));
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.some(i => i.message.includes("Ghost"))).toBe(true);
  });
  it("拒絕英雄池引用未知英雄", () => {
    const r = SeriesDatasetSchema.safeParse(dataset({ champions: allIds.slice(1).map(champ) }));
    expect(r.success).toBe(false);
  });
  it("拒絕 schemaVersion ≠ 1、completedGames > 4、非 ISO 時間", () => {
    expect(SeriesDatasetSchema.safeParse(dataset({ schemaVersion: 2 })).success).toBe(false);
    expect(SeriesDatasetSchema.safeParse(dataset({ generatedAt: "yesterday" })).success).toBe(false);
    const five = [0, 1, 2, 3, 4].map(n => game(n + 1, ["X1", "X1", "X1", "X1", "X1"], red));
    expect(SeriesDatasetSchema.safeParse(dataset({ completedGames: five })).success).toBe(false);
  });
});

describe("ChampionOverrideSchema", () => {
  it("空物件補預設值 status=null、tags=[]", () => {
    expect(ChampionOverrideSchema.parse({})).toEqual({ status: null, tags: [] });
  });
  it("拒絕不在列舉內的 status 與 tag", () => {
    expect(ChampionOverrideSchema.safeParse({ status: "PICK" }).success).toBe(false);
    expect(ChampionOverrideSchema.safeParse({ tags: ["FOO"] }).success).toBe(false);
  });
});
