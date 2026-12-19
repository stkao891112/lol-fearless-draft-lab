// @vitest-environment happy-dom
// Block 05 T1：BanBoard 互動測試（Demo 預設比分 2:1）
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { BanBoard } from "./BanBoard";

beforeEach(() => { draftStore.getState().resetDemo(); });
afterEach(() => { cleanup(); });

function renderBoard() {
  const onHoverBan = vi.fn<(championId: string | null) => void>();
  render(<BanBoard onHoverBan={onHoverBan} />);
  return { onHoverBan, rows: (): HTMLElement[] => screen.getAllByRole("button") };
}

/** noUncheckedIndexedAccess：索引取值可能為 undefined，測試中明確失敗 */
function rowAt(rows: HTMLElement[], index: number): HTMLElement {
  const row = rows[index];
  if (row === undefined) throw new Error(`第 ${index + 1} 列不存在`);
  return row;
}

describe("BanBoard", () => {
  it("標題與前 3 列（rank／名稱／oppDebtBan）", () => {
    const { rows } = renderBoard();
    expect(screen.getByText("BAN RECOMMENDATIONS")).toBeTruthy();

    const list = rows();
    const first = rowAt(list, 0);
    expect(within(first).getByText("#1")).toBeTruthy();
    expect(within(first).getByText("Leona")).toBeTruthy();
    expect(within(first).getByText("81.26")).toBeTruthy();

    const second = rowAt(list, 1);
    expect(within(second).getByText("#2")).toBeTruthy();
    expect(within(second).getByText("Zeri")).toBeTruthy();
    expect(within(second).getByText("63.37")).toBeTruthy();

    const third = rowAt(list, 2);
    expect(within(third).getByText("#3")).toBeTruthy();
    expect(within(third).getByText("LeBlanc")).toBeTruthy();
    expect(within(third).getByText("62.54")).toBeTruthy();
  });

  it("DOUBLE BANKRUPTCY 只出現一次且在 Leona 列", () => {
    const { rows } = renderBoard();
    expect(screen.getAllByText("DOUBLE BANKRUPTCY")).toHaveLength(1);
    const first = rowAt(rows(), 0);
    expect(first.textContent).toContain("Leona");
    expect(within(first).getByText("DOUBLE BANKRUPTCY")).toBeTruthy();
  });

  it("Leona 列顯示 headline（完整文字在 title）", () => {
    const { rows } = renderBoard();
    const expected = "Ban Leona: Marrow has 0 Comfort left and APX goes bankrupt on Engage & Frontline.";
    const row = rowAt(rows(), 0);
    expect(row.textContent).toContain(expected);
    const headline = within(row).getByTitle(expected);
    expect(headline.textContent).toBe(expected);
  });

  it("Bait Watch 列", () => {
    renderBoard();
    expect(screen.getByText("Bait Watch: Lee Sin (was #2)")).toBeTruthy();
  });

  it("hover／離開列會呼叫 onHoverBan", () => {
    const { onHoverBan, rows } = renderBoard();
    const row = rowAt(rows(), 0);
    fireEvent.mouseEnter(row);
    expect(onHoverBan).toHaveBeenLastCalledWith("Leona");
    fireEvent.mouseLeave(row);
    expect(onHoverBan).toHaveBeenLastCalledWith(null);
  });

  it("點擊列會開啟 RED 的證據卡", () => {
    const { rows } = renderBoard();
    fireEvent.click(rowAt(rows(), 1));
    expect(draftStore.getState().selectedChampion).toEqual({ side: "RED", championId: "Zeri" });
  });

  it("MUST_BAN 釘選置頂並顯示 MUST BAN", () => {
    const { rows } = renderBoard();
    act(() => { draftStore.getState().setStatus("RED", "Zeri", "MUST_BAN"); });
    const first = rowAt(rows(), 0);
    expect(within(first).getByText("#1")).toBeTruthy();
    expect(within(first).getByText("Zeri")).toBeTruthy();
    expect(within(first).getByText("MUST BAN")).toBeTruthy();
  });

  it("所有候選被 IGNORE 時顯示空清單文字", () => {
    renderBoard();
    act(() => {
      for (const id of Object.keys(draftStore.getState().overrides.RED)) {
        draftStore.getState().setStatus("RED", id, "IGNORE");
      }
    });
    expect(screen.getByText("No ban candidates — every option is Ignored or flagged as Bait.")).toBeTruthy();
  });
});
