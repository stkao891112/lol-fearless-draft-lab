import { describe, expect, it } from "vitest";
import demo from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema, type ScoreState } from "../data/schema";
import { SCORE_WEIGHTS } from "./constants";
import { buildDefaultOverrides, buildTeamContext } from "./context";
import { decide, funcDebt, ourChampionDebt, poolDebt, revealDebt } from "./debt";
import { championPriority } from "./priority";
import type { Decision } from "./types";

const dataset = SeriesDatasetSchema.parse(demo);
const blue = buildTeamContext(dataset, "BLUE", buildDefaultOverrides(dataset));
const debtAt = (id: string, s: ScoreState) => {
  const w = SCORE_WEIGHTS[s];
  return ourChampionDebt(blue, id, championPriority(blue, id).P, s, w.wNow, w.wFuture);
};

describe("§3.8.3 Azir／Hwei 債務拆解", () => {
  it("Azir：Dpool 40.82、Dfunc 94.75、Draw 67.78", () => {
    expect(poolDebt(blue, "Azir", false)).toBeCloseTo(40.82, 2);
    expect(funcDebt(blue, "Azir")).toBeCloseTo(94.75, 2);
    const r = debtAt("Azir", "2:1");
    expect(r.dReveal).toBe(0);
    expect(r.dRaw).toBeCloseTo(67.78, 2);
  });
  it("Hwei：Dpool 30.61、Dfunc 25.00、Draw 27.81", () => {
    expect(poolDebt(blue, "Hwei", false)).toBeCloseTo(30.61, 2);
    expect(funcDebt(blue, "Hwei")).toBeCloseTo(25, 2);
    expect(debtAt("Hwei", "2:1").dRaw).toBeCloseTo(27.81, 2);
  });

  const H: Decision = "HOLD_FOR_LATER", PN: Decision = "PLAY_NOW", C: Decision = "CONDITIONAL";
  const rows: [ScoreState, number, number, Decision, number, number, Decision][] = [
    ["0:0", 67.78, 10.56, H, 27.81, 33.73, PN],
    ["1:0", 71.17, 3.25, H, 29.20, 29.26, PN],
    ["0:1", 64.39, 17.87, C, 26.42, 38.20, PN],
    ["2:0", 74.56, -7.97, H, 30.59, 21.72, PN],
    ["1:1", 61.00, 21.25, C, 25.03, 39.59, PN],
    ["0:2", 23.72, 85.96, PN, 9.73, 76.42, PN],
    ["2:1", 71.17, -4.58, H, 29.20, 23.11, PN],
    ["1:2", 16.95, 88.82, PN, 6.95, 76.13, PN],
    ["2:2", 0.00, 117.51, PN, 0.00, 92.31, PN],
  ];
  it.each(rows)("比分 %s", (s, aD, aN, aS, hD, hN, hS) => {
    const a = debtAt("Azir", s);
    const h = debtAt("Hwei", s);
    expect(a.draftDebt).toBeCloseTo(aD, 2);
    expect(a.netPickScore).toBeCloseTo(aN, 2);
    expect(a.decision).toBe(aS);
    expect(h.draftDebt).toBeCloseTo(hD, 2);
    expect(h.netPickScore).toBeCloseTo(hN, 2);
    expect(h.decision).toBe(hS);
  });
  it("2:2 時 DraftDebt 嚴格為 0", () => {
    expect(debtAt("Azir", "2:2").draftDebt).toBe(0);
  });
});

describe("§3.8.4 我方其他英雄在 2:1", () => {
  // 註：Wukong／Xayah／Thresh 的 DraftDebt 精確值為 34.125／38.125／38.125（=1.05 × 32.5／36.31），
  // 規格表顯示為 34.12／38.12，與 toBeCloseTo(…, 2) 的 0.005 容差剛好卡邊界，故此處寫精確值。
  const rows: [string, string, number, number, number, number, number, number, Decision][] = [
    ["Hwei", "smb-mid", 61.54, 30.61, 25.00, 0, 29.20, 23.11, "PLAY_NOW"],
    ["MonkeyKing", "smb-jgl", 59.60, 40.00, 25.00, 0, 34.125, 16.54, "CONDITIONAL"],
    ["JarvanIV", "smb-jgl", 48.10, 30.00, 21.25, 0, 26.91, 13.98, "CONDITIONAL"],
    ["Xayah", "smb-bot", 58.92, 47.62, 25.00, 0, 38.125, 11.96, "CONDITIONAL"],
    ["Thresh", "smb-sup", 54.96, 47.62, 25.00, 0, 38.125, 8.59, "CONDITIONAL"],
    ["Draven", "smb-bot", 31.68, 16.67, 25.00, 0, 21.875, 5.05, "CONDITIONAL"],
    ["Viktor", "smb-mid", 44.21, 14.29, 59.00, 0, 38.475, -0.90, "CONDITIONAL"],
    ["Lucian", "smb-bot", 55.23, 35.71, 59.00, 0, 49.725, -2.78, "CONDITIONAL"],
    ["Azir", "smb-mid", 78.34, 40.82, 94.75, 0, 71.17, -4.58, "HOLD_FOR_LATER"],
    ["Nami", "smb-sup", 52.02, 35.71, 59.00, 0, 49.725, -5.51, "CONDITIONAL"],
    ["Ornn", "smb-top", 51.34, 40.54, 55.25, 0, 50.29, -6.65, "CONDITIONAL"],
    ["Aurora", "smb-top", 62.25, 40.54, 25.00, 25, 60.66, -7.74, "CONDITIONAL"],
    ["Poppy", "smb-jgl", 57.66, 50.00, 59.00, 0, 57.225, -8.22, "CONDITIONAL"],
  ];
  it.each(rows)("%s", (id, player, P, dPool, dFunc, dReveal, debt, net, dec) => {
    const pr = championPriority(blue, id);
    expect(pr.P).toBeCloseTo(P, 2);
    // 指派選手（D_pool 的 p）
    expect(pr.playerId).toBe(player);
    const r = debtAt(id, "2:1");
    expect(r.dPool).toBeCloseTo(dPool, 2);
    expect(r.dFunc).toBeCloseTo(dFunc, 2);
    expect(r.dReveal).toBe(dReveal);
    expect(r.draftDebt).toBeCloseTo(debt, 2);
    expect(r.netPickScore).toBeCloseTo(net, 2);
    expect(r.decision).toBe(dec);
  });
  it("Poppy 保費：無保險 30、加保 50", () => {
    expect(poolDebt(blue, "Poppy", false)).toBeCloseTo(30, 2);
    expect(poolDebt(blue, "Poppy", true)).toBeCloseTo(50, 2);
  });
});

describe("revealDebt", () => {
  it.each(["0:0", "1:0", "0:1", "2:0", "1:1", "2:1"] as ScoreState[])("%s → 25", s => {
    expect(revealDebt(true, s)).toBe(25);
  });
  it.each(["0:2", "1:2", "2:2"] as ScoreState[])("%s → 0", s => {
    expect(revealDebt(true, s)).toBe(0);
  });
  it("無 REVEAL_COST → 0", () => expect(revealDebt(false, "2:1")).toBe(0));
});

describe("decide 邊界", () => {
  it("debt=65 & wFuture=0.80 → HOLD", () => expect(decide(65, 50, 0.80)).toBe("HOLD_FOR_LATER"));
  it("debt=65 & wFuture=0.79 → 非 HOLD", () => expect(decide(65, 50, 0.79)).toBe("CONDITIONAL"));
  it("net=20 & debt=54.99 → PLAY_NOW", () => expect(decide(54.99, 20, 1)).toBe("PLAY_NOW"));
  it("debt=55 → 非 PLAY_NOW", () => expect(decide(55, 100, 1)).toBe("CONDITIONAL"));
  it("net=19.99 → CONDITIONAL", () => expect(decide(10, 19.99, 1)).toBe("CONDITIONAL"));
});
