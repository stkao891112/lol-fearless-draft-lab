import { describe, expect, it } from "vitest";
import demo from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema, type OverrideMap, type Side } from "../data/schema";
import { buildDefaultOverrides, buildTeamContext } from "./context";
import { championPriority } from "./priority";

const dataset = SeriesDatasetSchema.parse(demo);
const ctxOf = (side: Side, ov: OverrideMap = buildDefaultOverrides(dataset)) => buildTeamContext(dataset, side, ov);
const blue = ctxOf("BLUE");
const red = ctxOf("RED");

describe("§3.8.2 Champion Priority 拆解", () => {
  const cases = [
    { side: "BLUE", id: "Azir", player: "smb-mid", M: 82.35, vol: 100, wr: 0.7105, perf: 90.13, Prof: 95.56, flex: 0, sc: 0.5167, cv: 0.65, L: 33.67, Fit: 100, P: 78.34 },
    { side: "BLUE", id: "Hwei", player: "smb-mid", M: 64.71, vol: 85.66, wr: 0.6538, perf: 75.96, Prof: 81.30, flex: 0, sc: 0.4333, cv: 0.70, L: 31.33, Fit: 50, P: 61.54 },
    { side: "RED", id: "Leona", player: "apx-sup", M: 70.59, vol: 89.77, wr: 0.6786, perf: 82.14, Prof: 86.34, flex: 0, sc: 0.7667, cv: 0.60, L: 42.67, Fit: 100, P: 72.67 },
    { side: "RED", id: "LeeSin", player: "apx-jgl", M: 88.24, vol: 100, wr: 0.6944, perf: 86.11, Prof: 93.75, flex: 0, sc: 0.7667, cv: 0.75, L: 45.67, Fit: 50, P: 77.55 },
  ] as const;
  it.each(cases)("$id", c => {
    const r = championPriority(c.side === "BLUE" ? blue : red, c.id);
    expect(r.playerId).toBe(c.player);
    expect(r.M).toBeCloseTo(c.M, 2);
    expect(r.vol).not.toBeNull();
    expect(r.vol ?? NaN).toBeCloseTo(c.vol, 2);
    expect(r.shrunkWR ?? NaN).toBeCloseTo(c.wr, 2);
    expect(r.perf ?? NaN).toBeCloseTo(c.perf, 2);
    expect(r.Prof).toBeCloseTo(c.Prof, 2);
    expect(r.flexBonus).toBeCloseTo(c.flex, 2);
    expect(r.scarcity).toBeCloseTo(c.sc, 2);
    expect(r.counterValue).toBeCloseTo(c.cv, 2);
    expect(r.L).toBeCloseTo(c.L, 2);
    expect(r.Fit).toBeCloseTo(c.Fit, 2);
    expect(r.P).toBeCloseTo(c.P, 2);
    expect(r.lowSample).toBe(false);
  });

  it("跨位英雄取 P 最大者：Aurora = 62.25（Bastion）、Poppy = 57.66（Kestrel）", () => {
    const aurora = championPriority(blue, "Aurora");
    expect(aurora.P).toBeCloseTo(62.25, 2);
    expect(aurora.playerId).toBe("smb-top");
    expect(aurora.flexBonus).toBeCloseTo(0.5, 5);
    const poppy = championPriority(blue, "Poppy");
    expect(poppy.P).toBeCloseTo(57.66, 2);
    expect(poppy.playerId).toBe("smb-jgl");
    expect(poppy.flexBonus).toBeCloseTo(1, 5);
  });

  it("Low Sample：Camille（n=2）", () => {
    expect(championPriority(red, "Camille").lowSample).toBe(true);
  });
});

describe("n = 0 的 Prof 規則（人工案例：只留 Halden 的 Poppy, n=0）", () => {
  const halOnly = (ov: OverrideMap) => {
    const ctx = ctxOf("BLUE", ov);
    return { ...ctx, entries: ctx.entries.filter(e => e.championId !== "Poppy" || e.playerId === "smb-sup") };
  };
  it("無覆寫：Prof = 0，vol/perf/shrunkWR 為 null", () => {
    const r = championPriority(halOnly(buildDefaultOverrides(dataset)), "Poppy");
    expect(r.Prof).toBe(0);
    expect(r.vol).toBeNull();
    expect(r.perf).toBeNull();
    expect(r.shrunkWR).toBeNull();
    expect(r.lowSample).toBe(false);
  });
  it("COMFORT 覆寫：Prof = 75", () => {
    const ov = buildDefaultOverrides(dataset);
    ov.BLUE.Poppy = { status: "COMFORT", tags: ["DRAFT_INSURANCE"] };
    const r = championPriority(halOnly(ov), "Poppy");
    expect(r.Prof).toBe(75);
    expect(r.vol).toBeNull();
  });
});
