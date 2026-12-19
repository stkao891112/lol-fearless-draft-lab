// 黃金驗算表測試｜docs/02_PRODUCT_SPECIFICATION.md §3.8.1～§3.8.6
// 數值一律取自規格書原文，以 toBeCloseTo(expected, 2) 斷言；引擎實作完成前為紅燈（NOT_IMPLEMENTED）。
import { describe, expect, it } from "vitest";
import demoJson from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema, type ScoreState } from "../data/schema";
import { buildTeamContext, resolveOverrides, withoutChampion } from "./context";
import { coverage, coverageBand, rEff } from "./coverage";
import { evaluateSeries } from "./evaluateSeries";
import type { CoverageBand, Decision, EvaluatedChampion, EvaluatedSeries } from "./types";

const dataset = SeriesDatasetSchema.parse(demoJson);

// ── 小工具 ────────────────────────────────────────────────
function findChampion(list: readonly EvaluatedChampion[], id: string): EvaluatedChampion {
  const c = list.find(x => x.championId === id);
  if (!c) throw new Error(`清單中找不到英雄 ${id}`);
  return c;
}
const our = (r: EvaluatedSeries, id: string): EvaluatedChampion => findChampion(r.ourChampions, id);
const opp = (r: EvaluatedSeries, id: string): EvaluatedChampion => findChampion(r.oppChampions, id);

function playerIdOf(handle: string): string {
  const p = [...dataset.ourTeam.players, ...dataset.opponent.players].find(x => x.handle === handle);
  if (!p) throw new Error(`資料中找不到選手 ${handle}`);
  return p.id;
}

/** 移除某英雄後的 context（不帶使用者覆寫 = 資料預設） */
function ctxWithout(side: "BLUE" | "RED", championId: string) {
  const ctx = buildTeamContext(dataset, side, resolveOverrides(dataset, undefined));
  return withoutChampion(ctx, championId);
}
function ctxOf(side: "BLUE" | "RED") {
  return buildTeamContext(dataset, side, resolveOverrides(dataset, undefined));
}

// ── §3.8.1 基準覆蓋值 ────────────────────────────────────
describe("§3.8.1 基準覆蓋值（Game 4 開始、尚無本場 Ban）", () => {
  const rows: { tag: string; blue: number; blueBand: CoverageBand; red: number; redBand: CoverageBand }[] = [
    { tag: "ENGAGE", blue: 3.75, blueBand: "HEALTHY", red: 1.625, redBand: "CRITICAL_1_BAN_RISK" },
    { tag: "FRONTLINE", blue: 2.375, blueBand: "THIN", red: 1.125, redBand: "CRITICAL_1_BAN_RISK" },
    { tag: "AP_DAMAGE", blue: 2.85, blueBand: "THIN", red: 3.025, redBand: "HEALTHY" },
    { tag: "AD_DAMAGE", blue: 3.10, blueBand: "HEALTHY", red: 3.10, redBand: "HEALTHY" },
    { tag: "SCALING", blue: 1.725, blueBand: "CRITICAL_1_BAN_RISK", red: 2.625, redBand: "THIN" },
    { tag: "PEEL", blue: 3.50, blueBand: "HEALTHY", red: 0.70, redBand: "BANKRUPT" },
    { tag: "PICK", blue: 3.25, blueBand: "HEALTHY", red: 2.70, redBand: "THIN" },
    { tag: "LANE_PRESSURE", blue: 2.725, blueBand: "THIN", red: 3.80, redBand: "HEALTHY" },
  ];

  it.each(rows)("雙方覆蓋值與燈號：$tag", row => {
    const r = evaluateSeries(dataset, "2:1");
    expect(r.blue.coverage[row.tag as keyof typeof r.blue.coverage]).toBeCloseTo(row.blue, 2);
    expect(r.blue.bands[row.tag as keyof typeof r.blue.bands]).toBe(row.blueBand);
    expect(r.red.coverage[row.tag as keyof typeof r.red.coverage]).toBeCloseTo(row.red, 2);
    expect(r.red.bands[row.tag as keyof typeof r.red.bands]).toBe(row.redBand);
  });

  const afterLeona: { tag: string; cov: number; band: CoverageBand }[] = [
    { tag: "ENGAGE", cov: 0.875, band: "BANKRUPT" },
    { tag: "FRONTLINE", cov: 0.375, band: "BANKRUPT" },
    { tag: "AP_DAMAGE", cov: 3.025, band: "HEALTHY" },
    { tag: "AD_DAMAGE", cov: 3.10, band: "HEALTHY" },
    { tag: "SCALING", cov: 2.625, band: "THIN" },
    { tag: "PEEL", cov: 0.70, band: "BANKRUPT" },
    { tag: "PICK", cov: 2.70, band: "THIN" },
    { tag: "LANE_PRESSURE", cov: 3.80, band: "HEALTHY" },
  ];

  it.each(afterLeona)("APX 移除 Leona 後：$tag", row => {
    const ctx = ctxWithout("RED", "Leona");
    const cov = coverage(ctx);
    expect(cov[row.tag as keyof typeof cov]).toBeCloseTo(row.cov, 2);
    expect(coverageBand(cov[row.tag as keyof typeof cov])).toBe(row.band);
  });

  const rEffRows: { side: "BLUE" | "RED"; handle: string; expected: number }[] = [
    { side: "BLUE", handle: "Bastion", expected: 1.85 },
    { side: "BLUE", handle: "Kestrel", expected: 2.50 },
    { side: "BLUE", handle: "Soren", expected: 2.45 },
    { side: "BLUE", handle: "Vale", expected: 2.10 },
    { side: "BLUE", handle: "Halden", expected: 2.10 },
    { side: "RED", handle: "Ironside", expected: 2.10 },
    { side: "RED", handle: "Corvid", expected: 1.70 },
    { side: "RED", handle: "Quill", expected: 2.10 },
    { side: "RED", handle: "Rook", expected: 2.10 },
    { side: "RED", handle: "Marrow", expected: 1.45 },
  ];

  it.each(rEffRows)("R_eff（$side $handle）", row => {
    const r = evaluateSeries(dataset, "2:1");
    const summary = row.side === "BLUE" ? r.blue : r.red;
    expect(summary.rEff[playerIdOf(row.handle)]).toBeCloseTo(row.expected, 2);
  });

  it("我方 Protect target = Bastion", () => {
    const r = evaluateSeries(dataset, "2:1");
    expect(r.blue.bottleneckPlayerId).toBe(playerIdOf("Bastion"));
  });

  it("對手 Bottleneck Spotlight = Marrow", () => {
    const r = evaluateSeries(dataset, "2:1");
    expect(r.red.bottleneckPlayerId).toBe(playerIdOf("Marrow"));
  });
});

// ── §3.8.2 Champion Priority 拆解 ───────────────────────
describe("§3.8.2 Champion Priority 拆解", () => {
  const rows: {
    id: string; side: "BLUE" | "RED"; handle: string;
    M: number; vol: number; shrunkWR: number; perf: number; Prof: number;
    flexBonus: number; scarcity: number; cv: number; L: number; Fit: number; P: number;
  }[] = [
    { id: "Azir", side: "BLUE", handle: "Soren", M: 82.35, vol: 100.00, shrunkWR: 0.7105, perf: 90.13, Prof: 95.56, flexBonus: 0, scarcity: 0.5167, cv: 0.65, L: 33.67, Fit: 100, P: 78.34 },
    { id: "Hwei", side: "BLUE", handle: "Soren", M: 64.71, vol: 85.66, shrunkWR: 0.6538, perf: 75.96, Prof: 81.30, flexBonus: 0, scarcity: 0.4333, cv: 0.70, L: 31.33, Fit: 50, P: 61.54 },
    { id: "Leona", side: "RED", handle: "Marrow", M: 70.59, vol: 89.77, shrunkWR: 0.6786, perf: 82.14, Prof: 86.34, flexBonus: 0, scarcity: 0.7667, cv: 0.60, L: 42.67, Fit: 100, P: 72.67 },
    { id: "LeeSin", side: "RED", handle: "Corvid", M: 88.24, vol: 100.00, shrunkWR: 0.6944, perf: 86.11, Prof: 93.75, flexBonus: 0, scarcity: 0.7667, cv: 0.75, L: 45.67, Fit: 50, P: 77.55 },
  ];

  it.each(rows)("$id（$handle）全欄位", row => {
    const r = evaluateSeries(dataset, "2:1");
    const c = row.side === "BLUE" ? our(r, row.id) : opp(r, row.id);
    const p = c.priority;
    expect(c.assignedPlayerId).toBe(playerIdOf(row.handle));
    expect(p.playerId).toBe(playerIdOf(row.handle));
    expect(p.M).toBeCloseTo(row.M, 2);
    expect(p.vol).toBeCloseTo(row.vol, 2);
    expect(p.shrunkWR).toBeCloseTo(row.shrunkWR, 2);
    expect(p.perf).toBeCloseTo(row.perf, 2);
    expect(p.Prof).toBeCloseTo(row.Prof, 2);
    expect(p.flexBonus).toBeCloseTo(row.flexBonus, 2);
    expect(p.scarcity).toBeCloseTo(row.scarcity, 2);
    expect(p.counterValue).toBeCloseTo(row.cv, 2);
    expect(p.L).toBeCloseTo(row.L, 2);
    expect(p.Fit).toBeCloseTo(row.Fit, 2);
    expect(p.P).toBeCloseTo(row.P, 2);
  });
});

// ── §3.8.3 Azir／Hwei 債務拆解與 9 比分 ─────────────────
describe("§3.8.3 Azir／Hwei 債務拆解與 9 比分燈號", () => {
  const debtRows: { id: string; dPool: number; dFunc: number; dReveal: number; dRaw: number }[] = [
    { id: "Azir", dPool: 40.82, dFunc: 94.75, dReveal: 0, dRaw: 67.78 },
    { id: "Hwei", dPool: 30.61, dFunc: 25.00, dReveal: 0, dRaw: 27.81 },
  ];

  it.each(debtRows)("$id 的 D_pool / D_func / D_reveal / D_raw", row => {
    const r = evaluateSeries(dataset, "0:0");
    const c = our(r, row.id);
    expect(c.dPool).toBeCloseTo(row.dPool, 2);
    expect(c.dFunc).toBeCloseTo(row.dFunc, 2);
    expect(c.dReveal).toBeCloseTo(row.dReveal, 2);
    expect(c.dRaw).toBeCloseTo(row.dRaw, 2);
  });

  const scoreRows: {
    score: ScoreState; azirDebt: number; azirNet: number; azirDecision: Decision;
    hweiDebt: number; hweiNet: number; hweiDecision: Decision;
  }[] = [
    { score: "0:0", azirDebt: 67.78, azirNet: 10.56, azirDecision: "HOLD_FOR_LATER", hweiDebt: 27.81, hweiNet: 33.73, hweiDecision: "PLAY_NOW" },
    { score: "1:0", azirDebt: 71.17, azirNet: 3.25, azirDecision: "HOLD_FOR_LATER", hweiDebt: 29.20, hweiNet: 29.26, hweiDecision: "PLAY_NOW" },
    { score: "0:1", azirDebt: 64.39, azirNet: 17.87, azirDecision: "CONDITIONAL", hweiDebt: 26.42, hweiNet: 38.20, hweiDecision: "PLAY_NOW" },
    { score: "2:0", azirDebt: 74.56, azirNet: -7.97, azirDecision: "HOLD_FOR_LATER", hweiDebt: 30.59, hweiNet: 21.72, hweiDecision: "PLAY_NOW" },
    { score: "1:1", azirDebt: 61.00, azirNet: 21.25, azirDecision: "CONDITIONAL", hweiDebt: 25.03, hweiNet: 39.59, hweiDecision: "PLAY_NOW" },
    { score: "0:2", azirDebt: 23.72, azirNet: 85.96, azirDecision: "PLAY_NOW", hweiDebt: 9.73, hweiNet: 76.42, hweiDecision: "PLAY_NOW" },
    { score: "2:1", azirDebt: 71.17, azirNet: -4.58, azirDecision: "HOLD_FOR_LATER", hweiDebt: 29.20, hweiNet: 23.11, hweiDecision: "PLAY_NOW" },
    { score: "1:2", azirDebt: 16.95, azirNet: 88.82, azirDecision: "PLAY_NOW", hweiDebt: 6.95, hweiNet: 76.13, hweiDecision: "PLAY_NOW" },
    { score: "2:2", azirDebt: 0.00, azirNet: 117.51, azirDecision: "PLAY_NOW", hweiDebt: 0.00, hweiNet: 92.31, hweiDecision: "PLAY_NOW" },
  ];

  it.each(scoreRows)("比分 $score：Azir / Hwei 債務、Net 與燈號", row => {
    const r = evaluateSeries(dataset, row.score);
    const azir = our(r, "Azir");
    const hwei = our(r, "Hwei");
    expect(azir.draftDebt).toBeCloseTo(row.azirDebt, 2);
    expect(azir.netPickScore).toBeCloseTo(row.azirNet, 2);
    expect(azir.decision).toBe(row.azirDecision);
    expect(hwei.draftDebt).toBeCloseTo(row.hweiDebt, 2);
    expect(hwei.netPickScore).toBeCloseTo(row.hweiNet, 2);
    expect(hwei.decision).toBe(row.hweiDecision);
  });
});

// ── §3.8.4 我方其他英雄（2:1） ──────────────────────────
describe("§3.8.4 我方英雄在 2:1（Demo 主畫面）", () => {
  const rows: {
    id: string; handle: string; P: number; dPool: number; dFunc: number; dReveal: number;
    draftDebt: number; net: number; decision: Decision;
  }[] = [
    { id: "Hwei", handle: "Soren", P: 61.54, dPool: 30.61, dFunc: 25.00, dReveal: 0, draftDebt: 29.20, net: 23.11, decision: "PLAY_NOW" },
    { id: "MonkeyKing", handle: "Kestrel", P: 59.60, dPool: 40.00, dFunc: 25.00, dReveal: 0, draftDebt: 34.125, net: 16.54, decision: "CONDITIONAL" },
    { id: "JarvanIV", handle: "Kestrel", P: 48.10, dPool: 30.00, dFunc: 21.25, dReveal: 0, draftDebt: 26.91, net: 13.98, decision: "CONDITIONAL" },
    { id: "Xayah", handle: "Vale", P: 58.92, dPool: 47.62, dFunc: 25.00, dReveal: 0, draftDebt: 38.125, net: 11.96, decision: "CONDITIONAL" },
    { id: "Thresh", handle: "Halden", P: 54.96, dPool: 47.62, dFunc: 25.00, dReveal: 0, draftDebt: 38.125, net: 8.59, decision: "CONDITIONAL" },
    { id: "Draven", handle: "Vale", P: 31.68, dPool: 16.67, dFunc: 25.00, dReveal: 0, draftDebt: 21.875, net: 5.05, decision: "CONDITIONAL" },
    { id: "Viktor", handle: "Soren", P: 44.21, dPool: 14.29, dFunc: 59.00, dReveal: 0, draftDebt: 38.475, net: -0.90, decision: "CONDITIONAL" },
    { id: "Lucian", handle: "Vale", P: 55.23, dPool: 35.71, dFunc: 59.00, dReveal: 0, draftDebt: 49.725, net: -2.78, decision: "CONDITIONAL" },
    { id: "Azir", handle: "Soren", P: 78.34, dPool: 40.82, dFunc: 94.75, dReveal: 0, draftDebt: 71.17, net: -4.58, decision: "HOLD_FOR_LATER" },
    { id: "Nami", handle: "Halden", P: 52.02, dPool: 35.71, dFunc: 59.00, dReveal: 0, draftDebt: 49.725, net: -5.51, decision: "CONDITIONAL" },
    { id: "Ornn", handle: "Bastion", P: 51.34, dPool: 40.54, dFunc: 55.25, dReveal: 0, draftDebt: 50.29, net: -6.65, decision: "CONDITIONAL" },
    { id: "Aurora", handle: "Bastion", P: 62.25, dPool: 40.54, dFunc: 25.00, dReveal: 25, draftDebt: 60.66, net: -7.74, decision: "CONDITIONAL" },
    { id: "Poppy", handle: "Kestrel", P: 57.66, dPool: 50.00, dFunc: 59.00, dReveal: 0, draftDebt: 57.225, net: -8.22, decision: "CONDITIONAL" },
  ];

  it.each(rows)("$id（$handle）", row => {
    const r = evaluateSeries(dataset, "2:1");
    const c = our(r, row.id);
    expect(c.assignedPlayerId).toBe(playerIdOf(row.handle));
    expect(c.priority.P).toBeCloseTo(row.P, 2);
    expect(c.dPool).toBeCloseTo(row.dPool, 2);
    expect(c.dFunc).toBeCloseTo(row.dFunc, 2);
    expect(c.dReveal).toBeCloseTo(row.dReveal, 2);
    expect(c.draftDebt).toBeCloseTo(row.draftDebt, 2);
    expect(c.netPickScore).toBeCloseTo(row.net, 2);
    expect(c.decision).toBe(row.decision);
  });
});

// ── §3.8.5 Ban 排行（對手，2:1，乘數 1.105） ─────────────
describe("§3.8.5 Ban 排行（對手，2:1）", () => {
  const rows: {
    rank: number | null; id: string; pOpp: number; sBottle: number; sFunc: number; oppDebtBan: number;
  }[] = [
    { rank: 1, id: "Leona", pOpp: 72.67, sBottle: 51.72, sFunc: 100.00, oppDebtBan: 81.26 },
    { rank: null, id: "LeeSin", pOpp: 77.55, sBottle: 58.82, sFunc: 59.00, oppDebtBan: 72.30 },
    { rank: 2, id: "Zeri", pOpp: 65.67, sBottle: 47.62, sFunc: 59.00, oppDebtBan: 63.37 },
    { rank: 3, id: "Leblanc", pOpp: 63.51, sBottle: 47.62, sFunc: 59.00, oppDebtBan: 62.54 },
    { rank: 4, id: "Lulu", pOpp: 48.55, sBottle: 24.14, sFunc: 100.00, oppDebtBan: 61.26 },
    { rank: 5, id: "Gwen", pOpp: 53.22, sBottle: 35.71, sFunc: 59.00, oppDebtBan: 53.96 },
    { rank: 6, id: "Karma", pOpp: 37.46, sBottle: 24.14, sFunc: 85.00, oppDebtBan: 52.00 },
    { rank: 7, id: "Jayce", pOpp: 57.12, sBottle: 47.62, sFunc: 25.00, oppDebtBan: 48.79 },
    { rank: 8, id: "Sylas", pOpp: 55.14, sBottle: 35.71, sFunc: 25.00, oppDebtBan: 43.43 },
    { rank: 9, id: "Caitlyn", pOpp: 47.42, sBottle: 35.71, sFunc: 21.25, oppDebtBan: 39.20 },
    { rank: 10, id: "Nidalee", pOpp: 45.64, sBottle: 20.59, sFunc: 21.25, oppDebtBan: 32.66 },
    { rank: 11, id: "Camille", pOpp: 41.18, sBottle: 16.67, sFunc: 25.00, oppDebtBan: 30.66 },
    { rank: 12, id: "Graves", pOpp: 36.01, sBottle: 20.59, sFunc: 25.00, oppDebtBan: 30.18 },
    { rank: 13, id: "Smolder", pOpp: 38.63, sBottle: 16.67, sFunc: 25.00, oppDebtBan: 29.67 },
    { rank: 14, id: "Cassiopeia", pOpp: 31.47, sBottle: 16.67, sFunc: 25.00, oppDebtBan: 26.91 },
  ];

  it.each(rows)("$id：P_opp / S_bottle / S_func / OppDebtBan（rank $rank）", row => {
    const r = evaluateSeries(dataset, "2:1");
    const c = opp(r, row.id);
    expect(c.priority.P).toBeCloseTo(row.pOpp, 2);
    expect(c.sBottle).toBeCloseTo(row.sBottle, 2);
    expect(c.sFunc).toBeCloseTo(row.sFunc, 2);
    expect(c.oppDebtBan).toBeCloseTo(row.oppDebtBan, 2);
    expect(c.banRank).toBe(row.rank);
  });

  const ranked = rows.filter(r => r.rank !== null);

  it.each(ranked)("Ban 清單排名 #$rank = $id", row => {
    const r = evaluateSeries(dataset, "2:1");
    const entry = r.banList.find(e => e.championId === row.id);
    if (!entry) throw new Error(`Ban 清單找不到 ${row.id}`);
    expect(entry.rank).toBe(row.rank);
    expect(entry.pinned).toBe(false);
  });

  it("Lee Sin（BAN_BAIT）列於 Bait Watch，wouldBeRank = 2", () => {
    const r = evaluateSeries(dataset, "2:1");
    const entry = r.baitWatch.find(e => e.championId === "LeeSin");
    if (!entry) throw new Error("Bait Watch 找不到 LeeSin");
    expect(entry.wouldBeRank).toBe(2);
    expect(r.banList.some(e => e.championId === "LeeSin")).toBe(false);
  });

  it("Leona blastRadius = [ENGAGE, FRONTLINE] 且 zeroComfortLeft = true", () => {
    const r = evaluateSeries(dataset, "2:1");
    const leona = opp(r, "Leona");
    expect(leona.blastRadius).toEqual(["ENGAGE", "FRONTLINE"]);
    expect(leona.zeroComfortLeft).toBe(true);
  });

  const leonaScores: { score: ScoreState; expected: number }[] = [
    { score: "2:1", expected: 81.26 },
    { score: "1:2", expected: 75.38 },
    { score: "2:2", expected: 73.54 },
  ];

  it.each(leonaScores)("Leona 跨比分 $score = $expected", row => {
    const r = evaluateSeries(dataset, row.score);
    expect(opp(r, "Leona").oppDebtBan).toBeCloseTo(row.expected, 2);
    expect(opp(r, "Leona").banRank).toBe(1);
  });

  const leeSinScores: { score: ScoreState; expected: number }[] = [
    { score: "2:1", expected: 72.30 },
    { score: "1:2", expected: 67.07 },
    { score: "2:2", expected: 65.43 },
  ];

  it.each(leeSinScores)("Lee Sin 跨比分 $score = $expected", row => {
    const r = evaluateSeries(dataset, row.score);
    expect(opp(r, "LeeSin").oppDebtBan).toBeCloseTo(row.expected, 2);
  });
});

// ── §3.8.6 Counterfactual Regret（2:1） ─────────────────
describe("§3.8.6 Counterfactual Regret 黃金值（2:1）", () => {
  it("選用方案 Regret（Azir vs Hwei）= 41.98", () => {
    const planA = evaluateSeries(dataset, "2:1");
    const planB = evaluateSeries(dataset, "2:1");
    const debtA = our(planA, "Azir").draftDebt;
    const debtB = our(planB, "Hwei").draftDebt;
    if (debtA === undefined || debtB === undefined) throw new Error("缺少 draftDebt");
    expect(debtA - debtB).toBeCloseTo(41.98, 2);
  });

  it("Ban 方案 Regret(B vs A)（Ban Leona vs Ban Lee Sin）= 8.96", () => {
    const planA = evaluateSeries(dataset, "2:1");
    const planB = evaluateSeries(dataset, "2:1");
    const a = opp(planA, "Leona").oppDebtBan;
    const b = opp(planB, "LeeSin").oppDebtBan;
    if (a === undefined || b === undefined) throw new Error("缺少 oppDebtBan");
    expect(a - b).toBeCloseTo(8.96, 2);
  });

  const afterRows: {
    plan: string; removed: string; metric: string; expected: number; band?: CoverageBand;
  }[] = [
    { plan: "A：選 Azir", removed: "Azir", metric: "Soren R_eff after", expected: 1.45 },
    { plan: "A：選 Azir", removed: "Azir", metric: "SCALING", expected: 0.725, band: "BANKRUPT" },
    { plan: "A：選 Azir", removed: "Azir", metric: "AP_DAMAGE", expected: 1.85, band: "CRITICAL_1_BAN_RISK" },
    { plan: "A：選 Azir", removed: "Azir", metric: "PICK", expected: 3.25, band: "HEALTHY" },
    { plan: "A：選 Azir", removed: "Azir", metric: "LANE_PRESSURE", expected: 2.225, band: "THIN" },
    { plan: "B：選 Hwei", removed: "Hwei", metric: "Soren R_eff after", expected: 1.70 },
    { plan: "B：選 Hwei", removed: "Hwei", metric: "SCALING", expected: 1.35, band: "CRITICAL_1_BAN_RISK" },
    { plan: "B：選 Hwei", removed: "Hwei", metric: "AP_DAMAGE", expected: 2.10, band: "THIN" },
    { plan: "B：選 Hwei", removed: "Hwei", metric: "PICK", expected: 2.50, band: "THIN" },
    { plan: "B：選 Hwei", removed: "Hwei", metric: "LANE_PRESSURE", expected: 2.725, band: "THIN" },
  ];

  it.each(afterRows)("$plan → $metric", row => {
    const ctx = ctxWithout("BLUE", row.removed);
    if (row.metric === "Soren R_eff after") {
      expect(rEff(ctx, playerIdOf("Soren"))).toBeCloseTo(row.expected, 2);
      return;
    }
    const cov = coverage(ctx);
    const value = cov[row.metric as keyof typeof cov];
    expect(value).toBeCloseTo(row.expected, 2);
    if (row.band !== undefined) expect(coverageBand(value)).toBe(row.band);
  });

  it("Soren R_eff after 差額 = −0.25", () => {
    const a = rEff(ctxWithout("BLUE", "Azir"), playerIdOf("Soren"));
    const b = rEff(ctxWithout("BLUE", "Hwei"), playerIdOf("Soren"));
    expect(a - b).toBeCloseTo(-0.25, 2);
  });

  const banLeeSin: { tag: string; cov: number; band: CoverageBand }[] = [
    { tag: "ENGAGE", cov: 1.125, band: "CRITICAL_1_BAN_RISK" },
    { tag: "PICK", cov: 1.70, band: "CRITICAL_1_BAN_RISK" },
  ];

  it.each(banLeeSin)("Ban Lee Sin 後 APX $tag", row => {
    const cov = coverage(ctxWithout("RED", "LeeSin"));
    const value = cov[row.tag as keyof typeof cov];
    expect(value).toBeCloseTo(row.cov, 2);
    expect(coverageBand(value)).toBe(row.band);
  });

  it("基準 context 可建構（移除前）", () => {
    expect(ctxOf("BLUE").entries.length).toBeGreaterThan(0);
    expect(ctxOf("RED").entries.length).toBeGreaterThan(0);
  });
});

// ── 主管補測（Neon R2 抓漏）：§3.8.3 權重欄與 §3.8.5 Low Sample 備註 ──
describe("§3.8.3 表 2 權重欄／§3.8.5 Low Sample 備註", () => {
  it.each([
    ["2:1", 0.85, 1.05], ["1:2", 1.35, 0.25], ["2:2", 1.50, 0.00],
  ] as [ScoreState, number, number][])("%s → W_now %d / W_future %d", (score, wNow, wFuture) => {
    const r = evaluateSeries(dataset, score);
    expect(r.wNow).toBe(wNow);
    expect(r.wFuture).toBe(wFuture);
  });
  it.each(["Camille", "Smolder", "Cassiopeia"])("%s 為 Low Sample (n=2)", id => {
    const c = opp(evaluateSeries(dataset, "2:1"), id);
    expect(c.priority.lowSample).toBe(true);
  });
});
