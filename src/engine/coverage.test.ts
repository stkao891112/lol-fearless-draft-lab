import { describe, it, expect } from "vitest";
import demoJson from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema } from "../data/schema";
import type { FunctionTag } from "../data/schema";
import { buildTeamContext, resolveOverrides, withoutChampion } from "./context";
import type { TeamContext } from "./context";
import {
  bandPenalty,
  blastRadius,
  coverage,
  coverageBand,
  coverageBands,
  rEff,
  rEffAll,
  zeroComfortLeft,
} from "./coverage";

const dataset = SeriesDatasetSchema.parse(demoJson);
const overrides = resolveOverrides(dataset, undefined);
const blue: TeamContext = buildTeamContext(dataset, "BLUE", overrides);
const red: TeamContext = buildTeamContext(dataset, "RED", overrides);
const redWithoutLeona = withoutChampion(red, "Leona");

describe("coverage — §3.8.1 基準覆蓋值", () => {
  const expected: Record<FunctionTag, [number, number, number]> = {
    ENGAGE: [3.75, 1.625, 0.875],
    FRONTLINE: [2.375, 1.125, 0.375],
    AP_DAMAGE: [2.85, 3.025, 3.025],
    AD_DAMAGE: [3.1, 3.1, 3.1],
    SCALING: [1.725, 2.625, 2.625],
    PEEL: [3.5, 0.7, 0.7],
    PICK: [3.25, 2.7, 2.7],
    LANE_PRESSURE: [2.725, 3.8, 3.8],
  };

  it("我方 SMB 8 項覆蓋值", () => {
    const cov = coverage(blue);
    for (const tag of Object.keys(expected) as FunctionTag[]) {
      expect(cov[tag]).toBeCloseTo(expected[tag][0], 2);
    }
  });

  it("對手 APX 8 項覆蓋值", () => {
    const cov = coverage(red);
    for (const tag of Object.keys(expected) as FunctionTag[]) {
      expect(cov[tag]).toBeCloseTo(expected[tag][1], 2);
    }
  });

  it("APX 移除 Leona 後 8 項覆蓋值", () => {
    const cov = coverage(redWithoutLeona);
    for (const tag of Object.keys(expected) as FunctionTag[]) {
      expect(cov[tag]).toBeCloseTo(expected[tag][2], 2);
    }
  });

  it("8 個 FunctionTag 全部有 key", () => {
    const cov = coverage(blue);
    expect(Object.keys(cov).sort()).toEqual(
      ["AD_DAMAGE", "AP_DAMAGE", "ENGAGE", "FRONTLINE", "LANE_PRESSURE", "PEEL", "PICK", "SCALING"],
    );
  });

  it("跨位英雄只算一次（Poppy 三位持有者不重複計算）", () => {
    // Poppy：TOP BACKUP 0.35 / JGL COMFORT 0.75 / SUP BACKUP 0.35 → 取 0.75
    // FRONTLINE 2.375 = Ornn 0.75 + Poppy 0.75 + Wukong 0.5×1.0 + JarvanIV 0.5×0.75 - ... 由 §3.8.1 驗證
    expect(coverage(blue).FRONTLINE).toBeCloseTo(2.375, 2);
  });

  it("§3.8.1 燈號", () => {
    const bands = coverageBands(coverage(blue));
    expect(bands.ENGAGE).toBe("HEALTHY");
    expect(bands.FRONTLINE).toBe("THIN");
    expect(bands.AP_DAMAGE).toBe("THIN");
    expect(bands.AD_DAMAGE).toBe("HEALTHY");
    expect(bands.SCALING).toBe("CRITICAL_1_BAN_RISK");
    expect(bands.PEEL).toBe("HEALTHY");
    expect(bands.PICK).toBe("HEALTHY");
    expect(bands.LANE_PRESSURE).toBe("THIN");

    const redBands = coverageBands(coverage(red));
    expect(redBands.ENGAGE).toBe("CRITICAL_1_BAN_RISK");
    expect(redBands.FRONTLINE).toBe("CRITICAL_1_BAN_RISK");
    expect(redBands.PEEL).toBe("BANKRUPT");

    const afterBands = coverageBands(coverage(redWithoutLeona));
    expect(afterBands.ENGAGE).toBe("BANKRUPT");
    expect(afterBands.FRONTLINE).toBe("BANKRUPT");
  });
});

describe("rEff / rEffAll — §3.8.1", () => {
  const blueExpected: Record<string, number> = {
    "smb-top": 1.85,
    "smb-jgl": 2.5,
    "smb-mid": 2.45,
    "smb-bot": 2.1,
    "smb-sup": 2.1,
  };
  const redExpected: Record<string, number> = {
    "apx-top": 2.1,
    "apx-jgl": 1.7,
    "apx-mid": 2.1,
    "apx-bot": 2.1,
    "apx-sup": 1.45,
  };

  it("我方 5 位 R_eff", () => {
    const all = rEffAll(blue);
    expect(Object.keys(all)).toHaveLength(5);
    for (const [id, value] of Object.entries(blueExpected)) {
      expect(all[id]).toBeCloseTo(value, 2);
    }
  });

  it("對手 5 位 R_eff", () => {
    const all = rEffAll(red);
    expect(Object.keys(all)).toHaveLength(5);
    for (const [id, value] of Object.entries(redExpected)) {
      expect(all[id]).toBeCloseTo(value, 2);
    }
  });

  it("池全空（不在 ctx 中）回傳 0", () => {
    expect(rEff(blue, "not-a-player")).toBe(0);
  });

  it("§3.8.6：移除 Azir 後 Soren R_eff = 1.45", () => {
    expect(rEff(withoutChampion(blue, "Azir"), "smb-mid")).toBeCloseTo(1.45, 2);
  });
});

describe("coverageBand 邊界值", () => {
  it("半開區間", () => {
    expect(coverageBand(0.999)).toBe("BANKRUPT");
    expect(coverageBand(1.0)).toBe("CRITICAL_1_BAN_RISK");
    expect(coverageBand(1.999)).toBe("CRITICAL_1_BAN_RISK");
    expect(coverageBand(2.0)).toBe("THIN");
    expect(coverageBand(2.999)).toBe("THIN");
    expect(coverageBand(3.0)).toBe("HEALTHY");
  });

  it("不對輸入四捨五入：2.9999999999 → THIN、3.0 → HEALTHY", () => {
    expect(coverageBand(2.9999999999)).toBe("THIN");
    expect(coverageBand(3.0)).toBe("HEALTHY");
    expect(coverageBand(3.0000000001)).toBe("HEALTHY");
  });
});

describe("bandPenalty", () => {
  it("100 / 65 / 25 / 0", () => {
    expect(bandPenalty(0.5)).toBe(100);
    expect(bandPenalty(1.0)).toBe(65);
    expect(bandPenalty(2.0)).toBe(25);
    expect(bandPenalty(3.0)).toBe(0);
  });
});

describe("blastRadius / zeroComfortLeft — §3.8.5", () => {
  it("blastRadius(APX, Leona) = [ENGAGE, FRONTLINE]", () => {
    expect(blastRadius(red, "Leona")).toEqual(["ENGAGE", "FRONTLINE"]);
  });

  it("zeroComfortLeft(APX, Leona) = true", () => {
    expect(zeroComfortLeft(red, "Leona")).toBe(true);
  });

  it("未持有該英雄時 zeroComfortLeft 為 false", () => {
    expect(zeroComfortLeft(red, "NotAChampion")).toBe(false);
  });
});

describe("coverage 浮點累加防呆（主管補測）", () => {
  it("精確和為 3.0 的組合不可因浮點誤差掉成 THIN", async () => {
    const { TIER_WEIGHT } = await import("./constants");
    // 依序累加 0.375,0.375,0.175,0.375,1,0.35,0.175,0.175 在 JS 中會得到 2.9999999999999996
    const spec: [string, "P" | "S", "SIGNATURE" | "COMFORT" | "BACKUP"][] = [
      ["A", "S", "COMFORT"], ["B", "S", "COMFORT"], ["C", "S", "BACKUP"], ["D", "S", "COMFORT"],
      ["E", "P", "SIGNATURE"], ["F", "P", "BACKUP"], ["G", "S", "BACKUP"], ["H", "S", "BACKUP"],
    ];
    const meta = new Map(spec.map(([id, kind]) => [id, {
      id, name: id, pickRate: 0, banRate: 0,
      primaryTags: kind === "P" ? ["ENGAGE" as FunctionTag] : ["PEEL" as FunctionTag],
      secondaryTags: kind === "S" ? ["ENGAGE" as FunctionTag] : [],
    }]));
    const ctx = {
      side: "BLUE", team: { players: [] }, meta, overrides: {},
      entries: spec.map(([id, , tier]) => ({
        playerId: "p", handle: "p", role: "TOP", championId: id, baseTier: tier, tier,
        weight: TIER_WEIGHT[tier], wins: 0, games: 0, counterValue: 0,
      })),
    } as unknown as TeamContext;
    const cov = coverage(ctx);
    expect(cov.ENGAGE).toBe(3);
    expect(coverageBand(cov.ENGAGE)).toBe("HEALTHY");
  });
});
