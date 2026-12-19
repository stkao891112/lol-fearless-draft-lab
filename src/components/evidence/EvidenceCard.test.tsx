// @vitest-environment happy-dom
// Block 05 T3：EvidenceCard 互動測試（Demo 預設 2:1）
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { EvidenceCard } from "./EvidenceCard";

beforeEach(() => { draftStore.getState().resetDemo(); });
afterEach(() => { cleanup(); });

function open(side: "BLUE" | "RED", championId: string) {
  render(<EvidenceCard />);
  act(() => { draftStore.getState().selectChampion({ side, championId }); });
  return screen.getByRole("dialog");
}

function section(title: string): HTMLElement {
  const el = screen.getByText(title).closest("section");
  if (el === null) throw new Error(`找不到區塊 ${title}`);
  return el;
}

function rowOf(scope: HTMLElement, text: string): HTMLElement {
  const cell = within(scope).getByText(text);
  const li = cell.closest("li");
  if (li === null) throw new Error(`找不到 ${text} 的列`);
  return li;
}

describe("EvidenceCard", () => {
  it("未選擇英雄時不渲染 dialog", () => {
    render(<EvidenceCard />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("BLUE Azir：四區塊內容與關閉鈕", () => {
    const dialog = open("BLUE", "Azir");
    expect(dialog.getAttribute("aria-label")).toBe("Evidence: Azir");
    expect(within(dialog).getByLabelText("Close evidence")).toBeTruthy();

    expect(within(dialog).getByText(/Hold Azir/)).toBeTruthy();

    const formula = section("Formula Breakdown");
    expect(within(formula).getByText("DraftDebt")).toBeTruthy();
    expect(within(formula).getAllByText("71.17").length).toBeGreaterThan(0);
    expect(within(formula).getByText("×0.40")).toBeTruthy();

    const pool = section("Pool Impact");
    expect(within(pool).getAllByText("Soren").length).toBeGreaterThan(0);
    expect(within(pool).getAllByText("2.45 → 1.45").length).toBeGreaterThan(0);
    expect(within(rowOf(pool, "Hwei")).getByText("6/8")).toBeTruthy();
    expect(within(rowOf(pool, "Aurora")).getByText(/Low Sample/)).toBeTruthy();
    expect(screen.queryByText("0 Comfort Left")).toBeNull();

    expect(section("Function Coverage")).toBeTruthy();

    const context = section("Score State & Overrides");
    expect(within(context).getByText("0.85")).toBeTruthy();
    expect(within(context).getByText("1.05")).toBeTruthy();
    expect(within(context).getByText("Rule 1: Debt ≥ 65 and W_future ≥ 0.80 → HOLD")).toBeTruthy();
    expect(within(context).getByText("None")).toBeTruthy();
  });

  it("RED Leona：0 Comfort Left、對手公式、Blast Radius 標紅", () => {
    const dialog = open("RED", "Leona");
    expect(dialog.getAttribute("aria-label")).toBe("Evidence: Leona");
    expect(within(dialog).getByText("0 Comfort Left")).toBeTruthy();

    const formula = section("Formula Breakdown");
    for (const label of ["P_opp", "S_bottle", "S_func", "Multiplier"]) {
      expect(within(formula).getByText(label)).toBeTruthy();
    }

    const coverage = section("Function Coverage");
    expect(rowOf(coverage, "Engage").getAttribute("data-blast")).toBe("true");
    expect(rowOf(coverage, "Frontline").getAttribute("data-blast")).toBe("true");
  });

  it("Esc 關閉側欄", () => {
    render(<EvidenceCard />);
    act(() => { draftStore.getState().selectChampion({ side: "BLUE", championId: "Azir" }); });
    expect(screen.getByRole("dialog")).toBeTruthy();
    act(() => { fireEvent.keyDown(window, { key: "Escape" }); });
    expect(draftStore.getState().selectedChampion).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("關閉按鈕關閉側欄", () => {
    render(<EvidenceCard />);
    act(() => { draftStore.getState().selectChampion({ side: "BLUE", championId: "Azir" }); });
    act(() => { fireEvent.click(screen.getByLabelText("Close evidence")); });
    expect(draftStore.getState().selectedChampion).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("側欄沒開時 Esc 不會反應", () => {
    render(<EvidenceCard />);
    act(() => { draftStore.getState().selectChampion({ side: "BLUE", championId: "Azir" }); });
    act(() => { draftStore.getState().selectChampion(null); });
    act(() => { fireEvent.keyDown(window, { key: "Escape" }); });
    expect(draftStore.getState().selectedChampion).toBeNull();
  });

  it("選中英雄被設為 IGNORE 後側欄消失", () => {
    render(<EvidenceCard />);
    act(() => { draftStore.getState().selectChampion({ side: "BLUE", championId: "Azir" }); });
    expect(screen.getByRole("dialog")).toBeTruthy();
    act(() => { draftStore.getState().setStatus("BLUE", "Azir", "IGNORE"); });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
