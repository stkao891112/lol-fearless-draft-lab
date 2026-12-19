// Block 08 T0 黃金測試：docs/02 §3.7、§3.8.6
import { describe, expect, it } from "vitest";
import demoJson from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema } from "../data/schema";
import { computeRegret, regretCandidates } from "./regret";

const dataset = SeriesDatasetSchema.parse(demoJson);

describe("computeRegret PICK（2:1，§3.8.6）", () => {
  const r = computeRegret(dataset, "2:1", "PICK", "Azir", "Hwei");
  if (!r) throw new Error("PICK regret 不應為 null");

  it("Regret(Azir vs Hwei) = 41.98，B 較佳", () => {
    expect(r.regret).toBeCloseTo(41.98, 2);
    expect(r.better).toBe("B");
    expect(r.a.score).toBeCloseTo(71.17, 2);
    expect(r.b.score).toBeCloseTo(29.2, 2);
  });

  it("Soren R_eff after：A 1.45、B 1.70；兩方案同一選手", () => {
    expect(r.a.playerHandle).toBe("Soren");
    expect(r.b.playerHandle).toBe("Soren");
    expect(r.a.rEffAfter).toBeCloseTo(1.45, 2);
    expect(r.b.rEffAfter).toBeCloseTo(1.7, 2);
    expect(r.a.rEffBefore).toBeCloseTo(r.b.rEffBefore, 9);
  });

  const rows = [
    { tag: "SCALING", a: 0.725, ab: "BANKRUPT", b: 1.35, bb: "CRITICAL_1_BAN_RISK" },
    { tag: "AP_DAMAGE", a: 1.85, ab: "CRITICAL_1_BAN_RISK", b: 2.1, bb: "THIN" },
    { tag: "PICK", a: 3.25, ab: "HEALTHY", b: 2.5, bb: "THIN" },
    { tag: "LANE_PRESSURE", a: 2.225, ab: "THIN", b: 2.725, bb: "THIN" },
  ] as const;
  it.each(rows)("$tag after：A $a／B $b", row => {
    expect(r.a.coverageAfter[row.tag]).toBeCloseTo(row.a, 3);
    expect(r.a.bandsAfter[row.tag]).toBe(row.ab);
    expect(r.b.coverageAfter[row.tag]).toBeCloseTo(row.b, 3);
    expect(r.b.bandsAfter[row.tag]).toBe(row.bb);
  });

  it("決策燈號：Azir HOLD、Hwei 有燈號", () => {
    expect(r.a.decision).toBe("HOLD_FOR_LATER");
    expect(r.b.decision).not.toBeNull();
  });

  it("A/B 對調 → regret 變號、better 對調", () => {
    const s = computeRegret(dataset, "2:1", "PICK", "Hwei", "Azir");
    expect(s?.regret).toBeCloseTo(-41.98, 2);
    expect(s?.better).toBe("A");
  });
});

describe("computeRegret BAN（2:1，§3.8.6）", () => {
  it("Regret(Ban Lee Sin vs Ban Leona) = 8.96，B（Leona）較佳", () => {
    const r = computeRegret(dataset, "2:1", "BAN", "LeeSin", "Leona");
    expect(r?.regret).toBeCloseTo(8.96, 2);
    expect(r?.better).toBe("B");
    expect(r?.a.score).toBeCloseTo(72.3, 2);
    expect(r?.b.score).toBeCloseTo(81.26, 2);
    expect(r?.a.decision).toBeNull();
  });

  it("Ban Lee Sin 後 APX ENGAGE 1.125、PICK 1.70（皆 CRITICAL）", () => {
    const r = computeRegret(dataset, "2:1", "BAN", "LeeSin", "Leona");
    expect(r?.a.coverageAfter.ENGAGE).toBeCloseTo(1.125, 3);
    expect(r?.a.bandsAfter.ENGAGE).toBe("CRITICAL_1_BAN_RISK");
    expect(r?.a.coverageAfter.PICK).toBeCloseTo(1.7, 3);
    expect(r?.a.bandsAfter.PICK).toBe("CRITICAL_1_BAN_RISK");
  });
});

describe("邊界", () => {
  it("同一隻 → null", () => {
    expect(computeRegret(dataset, "2:1", "PICK", "Azir", "Azir")).toBeNull();
  });
  it("不存在／已鎖定英雄 → null；PICK 模式傳對手英雄 → null", () => {
    expect(computeRegret(dataset, "2:1", "PICK", "Azir", "NoSuchChamp")).toBeNull();
    expect(computeRegret(dataset, "2:1", "PICK", "Azir", "Leona")).toBeNull();
  });
  it("候選清單：PICK 含 Azir 不含 Leona；BAN 含 Leona", () => {
    expect(regretCandidates(dataset, "2:1", "PICK")).toContain("Azir");
    expect(regretCandidates(dataset, "2:1", "PICK")).not.toContain("Leona");
    expect(regretCandidates(dataset, "2:1", "BAN")).toContain("Leona");
  });
  it("BO3 資料集不丟例外", () => {
    const ds = { ...dataset, format: "BO3" as const, completedGames: dataset.completedGames.slice(0, 2) };
    expect(() => computeRegret(ds, "1:1", "PICK", "Azir", "Hwei")).not.toThrow();
  });
});
