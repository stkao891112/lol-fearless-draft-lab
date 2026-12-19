import { describe, expect, it } from "vitest";
import demo from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema, type OverrideMap, type ScoreState } from "../data/schema";
import { SCORE_WEIGHTS } from "./constants";
import { availableChampionIds, buildDefaultOverrides, buildTeamContext, type TeamContext } from "./context";
import { banRanking, oppDebtBan, type OppDebtResult } from "./ban";
import { championPriority } from "./priority";

const dataset = SeriesDatasetSchema.parse(demo);
const redCtx = (ov: OverrideMap = buildDefaultOverrides(dataset)) => buildTeamContext(dataset, "RED", ov);
const red = redCtx();
const scoreOf = (ctx: TeamContext, id: string, s: ScoreState) =>
  oppDebtBan(ctx, id, championPriority(ctx, id).P, SCORE_WEIGHTS[s].wFuture);
const allScores = (ctx: TeamContext, s: ScoreState) =>
  new Map<string, OppDebtResult>(availableChampionIds(ctx).map(id => [id, scoreOf(ctx, id, s)]));

describe("§3.8.5 OppDebtBan（2:1）", () => {
  const rows: [string, number, number, number, number][] = [
    ["Leona", 72.67, 51.72, 100.00, 81.26],
    ["LeeSin", 77.55, 58.82, 59.00, 72.30],
    ["Zeri", 65.67, 47.62, 59.00, 63.37],
    ["Leblanc", 63.51, 47.62, 59.00, 62.54],
    ["Lulu", 48.55, 24.14, 100.00, 61.26],
    ["Gwen", 53.22, 35.71, 59.00, 53.96],
    ["Karma", 37.46, 24.14, 85.00, 52.00],
    ["Jayce", 57.12, 47.62, 25.00, 48.79],
    ["Sylas", 55.14, 35.71, 25.00, 43.43],
    ["Caitlyn", 47.42, 35.71, 21.25, 39.20],
    ["Nidalee", 45.64, 20.59, 21.25, 32.66],
    ["Camille", 41.18, 16.67, 25.00, 30.66],
    ["Graves", 36.01, 20.59, 25.00, 30.18],
    ["Smolder", 38.63, 16.67, 25.00, 29.67],
    ["Cassiopeia", 31.47, 16.67, 25.00, 26.91],
  ];
  it.each(rows)("%s", (id, p, sb, sf, total) => {
    const r = scoreOf(red, id, "2:1");
    expect(r.pOpp).toBeCloseTo(p, 2);
    expect(r.sBottle).toBeCloseTo(sb, 2);
    expect(r.sFunc).toBeCloseTo(sf, 2);
    expect(r.oppDebtBan).toBeCloseTo(total, 2);
  });

  it("排名 #1～#14，Lee Sin 進 Bait Watch（wouldBeRank=2）", () => {
    const { banList, baitWatch } = banRanking(red, allScores(red, "2:1"));
    expect(banList.map(b => b.championId)).toEqual([
      "Leona", "Zeri", "Leblanc", "Lulu", "Gwen", "Karma", "Jayce", "Sylas",
      "Caitlyn", "Nidalee", "Camille", "Graves", "Smolder", "Cassiopeia",
    ]);
    expect(banList.map(b => b.rank)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    expect(banList.every(b => !b.pinned)).toBe(true);
    expect(baitWatch).toEqual([{ championId: "LeeSin", wouldBeRank: 2 }]);
  });

  it("Leona 跨比分：2:1 81.26、1:2 75.38、2:2 73.54", () => {
    expect(scoreOf(red, "Leona", "2:1").oppDebtBan).toBeCloseTo(81.26, 2);
    expect(scoreOf(red, "Leona", "1:2").oppDebtBan).toBeCloseTo(75.38, 2);
    expect(scoreOf(red, "Leona", "2:2").oppDebtBan).toBeCloseTo(73.54, 2);
  });
  it("Lee Sin 跨比分：72.30 / 67.07 / 65.43", () => {
    expect(scoreOf(red, "LeeSin", "2:1").oppDebtBan).toBeCloseTo(72.30, 2);
    expect(scoreOf(red, "LeeSin", "1:2").oppDebtBan).toBeCloseTo(67.07, 2);
    expect(scoreOf(red, "LeeSin", "2:2").oppDebtBan).toBeCloseTo(65.43, 2);
  });
});

describe("覆寫：MUST_BAN／IGNORE", () => {
  it("MUST_BAN 釘選置頂（多個依 OppDebtBan 排）", () => {
    const ov = buildDefaultOverrides(dataset);
    ov.RED.Cassiopeia = { status: "MUST_BAN", tags: [] };
    ov.RED.Smolder = { status: "MUST_BAN", tags: [] };
    const ctx = redCtx(ov);
    const { banList } = banRanking(ctx, allScores(ctx, "2:1"));
    expect(banList.slice(0, 3)).toEqual([
      { championId: "Smolder", rank: 1, pinned: true },
      { championId: "Cassiopeia", rank: 2, pinned: true },
      { championId: "Leona", rank: 3, pinned: false },
    ]);
    expect(banList).toHaveLength(14);
  });
  it("MUST_BAN 且清除 BAN_BAIT：Lee Sin 回到清單並置頂、Bait Watch 為空", () => {
    const ov = buildDefaultOverrides(dataset);
    ov.RED.LeeSin = { status: "MUST_BAN", tags: [] };
    const ctx = redCtx(ov);
    const { banList, baitWatch } = banRanking(ctx, allScores(ctx, "2:1"));
    expect(banList[0]).toEqual({ championId: "LeeSin", rank: 1, pinned: true });
    expect(banList[1]?.championId).toBe("Leona");
    expect(banList).toHaveLength(15);
    expect(baitWatch).toEqual([]);
  });
  it("IGNORE 排除：Leona 不在清單，Zeri 升為 #1；Lee Sin wouldBeRank 變 1", () => {
    const ov = buildDefaultOverrides(dataset);
    ov.RED.Leona = { status: "IGNORE", tags: [] };
    const ctx = redCtx(ov);
    const { banList, baitWatch } = banRanking(ctx, allScores(ctx, "2:1"));
    expect(banList.find(b => b.championId === "Leona")).toBeUndefined();
    expect(banList[0]).toEqual({ championId: "Zeri", rank: 1, pinned: false });
    expect(banList).toHaveLength(13);
    expect(baitWatch).toEqual([{ championId: "LeeSin", wouldBeRank: 1 }]);
  });
  it("同分：S_func 高者優先，再依字母序", () => {
    const mk = (o: number, f: number): OppDebtResult => ({ pOpp: 0, sBottle: 0, sFunc: f, oppDebtBan: o });
    const scores = new Map([["Zeri", mk(50, 10)], ["Gwen", mk(50, 10)], ["Jayce", mk(50, 20)]]);
    const { banList } = banRanking(red, scores);
    expect(banList.map(b => b.championId)).toEqual(["Jayce", "Gwen", "Zeri"]);
  });
  it("同分最後依英雄「顯示名稱」而非 championId（§3.6；主管補測）", () => {
    const mk = (o: number, f: number): OppDebtResult => ({ pOpp: 0, sBottle: 0, sFunc: f, oppDebtBan: o });
    // MonkeyKing 的顯示名為 Wukong：依名稱 Sylas < Wukong；若誤用 id 會變成 MonkeyKing 在前
    const scores = new Map([["MonkeyKing", mk(40, 10)], ["Sylas", mk(40, 10)]]);
    const { banList } = banRanking(red, scores);
    expect(banList.map(b => b.championId)).toEqual(["Sylas", "MonkeyKing"]);
  });
});
