// @vitest-environment happy-dom
// Block 05 T2：FUNCTION MATRIX 互動測試（基準 / hover 預覽 / 回到基準）
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { FunctionMatrix } from "./FunctionMatrix";

beforeEach(() => { draftStore.getState().resetDemo(); });
afterEach(() => { cleanup(); });

function cellText(side: "BLUE" | "RED", tag: string): string {
  return screen.getByTestId(`cell-${side}-${tag}`).textContent ?? "";
}

function cellBand(side: "BLUE" | "RED", tag: string): string | null {
  return screen.getByTestId(`cell-${side}-${tag}`).querySelector("[data-band]")?.getAttribute("data-band") ?? null;
}

describe("FunctionMatrix", () => {
  it("基準（2:1）顯示 8 列與兩隊簡稱", () => {
    render(<FunctionMatrix previewBanId={null} />);
    expect(screen.getByText("FUNCTION MATRIX")).toBeTruthy();
    expect(screen.getByText("SMB")).toBeTruthy();
    expect(screen.getByText("APX")).toBeTruthy();
    for (const tag of ["ENGAGE","FRONTLINE","AP_DAMAGE","AD_DAMAGE","SCALING","PEEL","PICK","LANE_PRESSURE"]) {
      expect(screen.getByTestId(`cell-BLUE-${tag}`)).toBeTruthy();
      expect(screen.getByTestId(`cell-RED-${tag}`)).toBeTruthy();
    }
    expect(cellText("BLUE", "ENGAGE")).toContain("3.75");
    expect(cellText("RED", "ENGAGE")).toContain("1.63");
    expect(cellText("BLUE", "FRONTLINE")).toContain("2.38");
    expect(cellText("RED", "FRONTLINE")).toContain("1.13");
    expect(cellText("RED", "PEEL")).toContain("0.70");
    expect(cellBand("RED", "PEEL")).toBe("BANKRUPT");
    expect(cellBand("BLUE", "SCALING")).toBe("CRITICAL_1_BAN_RISK");
    expect(screen.queryByText(/Preview:/)).toBeNull();
  });

  it("previewBanId=Leona：APX 欄顯示 before → after，SMB 不變", () => {
    render(<FunctionMatrix previewBanId="Leona" />);
    expect(screen.getByText("Preview: Ban Leona")).toBeTruthy();

    expect(cellText("RED", "ENGAGE")).toContain("1.63 → 0.88");
    expect(cellBand("RED", "ENGAGE")).toBe("BANKRUPT");
    expect(cellText("RED", "FRONTLINE")).toContain("1.13 → 0.38");
    expect(cellBand("RED", "FRONTLINE")).toBe("BANKRUPT");
    // 未變的格子只顯示一個數字
    expect(cellText("RED", "AP_DAMAGE")).toContain("3.03");
    expect(cellText("RED", "AP_DAMAGE")).not.toContain("→");
    // 我方欄完全不變
    expect(cellText("BLUE", "ENGAGE")).toContain("3.75");
    expect(cellBand("BLUE", "SCALING")).toBe("CRITICAL_1_BAN_RISK");
  });

  it("previewBanId 回到 null：回到基準顯示", () => {
    const { rerender } = render(<FunctionMatrix previewBanId="Leona" />);
    expect(cellText("RED", "ENGAGE")).toContain("1.63 → 0.88");

    rerender(<FunctionMatrix previewBanId={null} />);
    expect(cellText("RED", "ENGAGE")).toContain("1.63");
    expect(cellText("RED", "ENGAGE")).not.toContain("→");
    expect(screen.queryByText(/Preview:/)).toBeNull();
  });
});
