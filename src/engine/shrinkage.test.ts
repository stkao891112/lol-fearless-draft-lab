import { describe, it, expect } from "vitest";
import { isLowSample, performance, shrunkWinRate, volume } from "./shrinkage";

describe("shrunkWinRate", () => {
  it("3 戰 3 勝 → 0.6875（§3.1）", () => {
    expect(shrunkWinRate(3, 3)).toBeCloseTo(0.6875, 4);
  });

  it("無樣本時回傳先驗 0.5", () => {
    expect(shrunkWinRate(0, 0)).toBeCloseTo(0.5, 10);
  });
});

describe("volume", () => {
  it("n = 0 時回傳 0", () => {
    expect(volume(0)).toBe(0);
  });

  it("n = 12 以上飽和為 100", () => {
    expect(volume(12)).toBeCloseTo(100, 10);
    expect(volume(14)).toBeCloseTo(100, 10);
  });

  it("Azir 11/14 → Vol 100", () => {
    expect(volume(14)).toBeCloseTo(100, 2);
  });

  it("Hwei 6/8 → Vol 85.66（§3.8.2）", () => {
    expect(volume(8)).toBeCloseTo(85.66, 2);
  });

  it("單調遞增", () => {
    expect(volume(3)).toBeLessThan(volume(8));
  });
});

describe("performance", () => {
  it("Azir 11/14 → WR 0.7105、Perf 90.13（§3.8.2）", () => {
    expect(shrunkWinRate(11, 14)).toBeCloseTo(0.7105, 4);
    expect(performance(11, 14)).toBeCloseTo(90.13, 2);
  });

  it("Hwei 6/8 → Perf 75.96（§3.8.2）", () => {
    expect(performance(6, 8)).toBeCloseTo(75.96, 2);
  });

  it("下限與上限夾在 0～100", () => {
    expect(performance(0, 50)).toBe(0);
    expect(performance(50, 50)).toBe(100);
  });
});

describe("isLowSample", () => {
  it("0 < n < 3 為低樣本", () => {
    expect(isLowSample(0)).toBe(false);
    expect(isLowSample(1)).toBe(true);
    expect(isLowSample(2)).toBe(true);
    expect(isLowSample(3)).toBe(false);
  });
});
