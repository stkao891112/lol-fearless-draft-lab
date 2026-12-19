import { describe, expect, it } from "vitest";
import demo from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema } from "../data/schema";
import { FUNCTION_TAGS } from "./constants";
import { evaluateSeries } from "./evaluateSeries";
import { attachReasons } from "./reasons";
import { previewRedAfterBan } from "./preview";

const DEMO_DATASET = SeriesDatasetSchema.parse(demo);

describe("previewRedAfterBan（Block 05 T0）", () => {
  const series = attachReasons(DEMO_DATASET, evaluateSeries(DEMO_DATASET, "2:1"), undefined);
  const leona = series.oppChampions.find(c => c.championId === "Leona");

  it("回傳完整 8 列，且 Leona 的 Blast Radius 功能 Ban 後變 BANKRUPT", () => {
    const p = previewRedAfterBan(DEMO_DATASET, undefined, "Leona");
    expect(Object.keys(p.coverage).sort()).toEqual([...FUNCTION_TAGS].sort());
    expect(leona?.blastRadius.length).toBe(2);
    for (const tag of leona?.blastRadius ?? []) {
      expect(series.red.bands[tag]).not.toBe("BANKRUPT");
      expect(p.bands[tag]).toBe("BANKRUPT");
    }
  });

  it("與 EvidenceCard ③ 的 after 一致（相關功能）", () => {
    const p = previewRedAfterBan(DEMO_DATASET, undefined, "Leona");
    expect(leona?.reasons?.evidence.coverage.length ?? 0).toBeGreaterThan(0);
    for (const row of leona?.reasons?.evidence.coverage ?? []) {
      expect(p.coverage[row.tag]).toBeCloseTo(row.after, 9);
    }
  });

  it("不存在的英雄 → 等於基準覆蓋值", () => {
    const p = previewRedAfterBan(DEMO_DATASET, undefined, "__none__");
    for (const tag of FUNCTION_TAGS) expect(p.coverage[tag]).toBeCloseTo(series.red.coverage[tag], 9);
  });

  it("帶 RED 覆寫（IGNORE 覆蓋照算）時與 evaluateSeries 一致", () => {
    const ov = { BLUE: {}, RED: { LeeSin: { status: "IGNORE" as const, tags: [] }, Jayce: { status: "COMFORT" as const, tags: [] } } };
    const base = evaluateSeries(DEMO_DATASET, "2:1", ov);
    const none = previewRedAfterBan(DEMO_DATASET, ov, "__none__");
    for (const tag of FUNCTION_TAGS) expect(none.coverage[tag]).toBeCloseTo(base.red.coverage[tag], 9);
    const afterLee = previewRedAfterBan(DEMO_DATASET, ov, "LeeSin");
    expect(afterLee.coverage.ENGAGE).toBeLessThan(base.red.coverage.ENGAGE);
  });
});
