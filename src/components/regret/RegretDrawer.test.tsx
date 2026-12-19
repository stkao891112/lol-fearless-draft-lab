// @vitest-environment happy-dom
// Block 08 T3：RegretDrawer 互動測試（Demo 預設 2:1）
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FUNCTION_TAGS } from "../../engine/constants";
import { computeRegret } from "../../engine/regret";
import { TAG_LABEL } from "../../engine/reasons";
import { DEMO_DATASET, draftStore } from "../../store/useDraftStore";
import { BAND_META } from "../ui/constants";
import { RegretDrawer } from "./RegretDrawer";

/** 測試前確認 Demo 預設比分為 2:1；不是就 setState 設成 2:1 */
function ensureDemoScore(): void {
  if (draftStore.getState().scoreState !== "2:1") {
    act(() => { draftStore.setState({ scoreState: "2:1" }); });
  }
  expect(draftStore.getState().scoreState).toBe("2:1");
}

beforeEach(() => {
  draftStore.getState().resetDemo();
  ensureDemoScore();
});
afterEach(() => { cleanup(); });

function renderDrawer(initialKind?: "PICK" | "BAN") {
  const onClose = vi.fn();
  const props = initialKind === undefined
    ? { open: true, onClose }
    : { open: true, onClose, initialKind };
  render(<RegretDrawer {...props} />);
  return { onClose, dialog: screen.getByRole("dialog") };
}

function rowOf(label: string): HTMLElement {
  const th = screen.getByRole("rowheader", { name: label });
  const tr = th.closest("tr");
  if (tr === null) throw new Error(`找不到 ${label} 的列`);
  return tr;
}

/** 該列的 A、B 兩欄 */
function cellsOf(label: string): { a: HTMLElement; b: HTMLElement } {
  const cells = within(rowOf(label)).getAllByRole("cell");
  const a = cells[0];
  const b = cells[1];
  if (a === undefined || b === undefined) throw new Error(`${label} 欄位不足`);
  return { a, b };
}

function selectPlan(which: "Plan A" | "Plan B", championId: string): void {
  act(() => { fireEvent.change(screen.getByLabelText(which), { target: { value: championId } }); });
}

const BANDS = new Set(Object.values(BAND_META).map(m => m.label));

describe("RegretDrawer", () => {
  it("open=false 不渲染", () => {
    render(<RegretDrawer open={false} onClose={() => {}} />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("PICK 預設：Regret = 41.98、Plan B (Hwei) costs less.，且每一欄都正確", () => {
    const { dialog } = renderDrawer();
    expect(dialog.getAttribute("aria-label")).toBe("Compare A/B (Regret)");
    expect(within(dialog).getByLabelText("Close compare")).toBeTruthy();

    expect(screen.getByText("Regret = 41.98")).toBeTruthy();
    expect(screen.getByText("Plan B (Hwei) costs less.")).toBeTruthy();

    // 模式切換按鈕 aria-pressed
    expect(screen.getByRole("button", { name: "PICK" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "BAN" }).getAttribute("aria-pressed")).toBe("false");

    // 預設選單值
    expect((screen.getByLabelText("Plan A") as HTMLSelectElement).value).toBe("Azir");
    expect((screen.getByLabelText("Plan B") as HTMLSelectElement).value).toBe("Hwei");

    // 分數欄（DraftDebt）
    expect(screen.getAllByText("DraftDebt").length).toBe(2);
    expect(screen.getAllByText("71.17").length).toBeGreaterThan(0);
    expect(screen.getAllByText("29.20").length).toBeGreaterThan(0);

    // 受影響選手
    const player = cellsOf("Player");
    expect(player.a.textContent).toBe("Soren");
    expect(player.b.textContent).toBe("Soren");

    // R_eff after
    const rEff = cellsOf("R_eff after");
    expect(rEff.a.textContent).toBe("1.45");
    expect(rEff.b.textContent).toBe("1.70");

    // 黃金值（§3.8.6）
    const scaling = cellsOf("Scaling");
    expect(within(scaling.a).getByText("0.725")).toBeTruthy();
    expect(within(scaling.a).getByText("BANKRUPT")).toBeTruthy();
    expect(within(scaling.b).getByText("1.35")).toBeTruthy();
    expect(within(scaling.b).getByText("CRITICAL")).toBeTruthy();

    const ap = cellsOf("AP Damage");
    expect(within(ap.a).getByText("1.85")).toBeTruthy();
    expect(within(ap.a).getByText("CRITICAL")).toBeTruthy();
    expect(within(ap.b).getByText("2.1")).toBeTruthy();
    expect(within(ap.b).getByText("THIN")).toBeTruthy();

    const pick = cellsOf("Pick");
    expect(within(pick.a).getByText("3.25")).toBeTruthy();
    expect(within(pick.a).getByText("HEALTHY")).toBeTruthy();
    expect(within(pick.b).getByText("2.5")).toBeTruthy();
    expect(within(pick.b).getByText("THIN")).toBeTruthy();

    const lane = cellsOf("Lane Pressure");
    expect(within(lane.a).getByText("2.225")).toBeTruthy();
    expect(within(lane.a).getByText("THIN")).toBeTruthy();
    expect(within(lane.b).getByText("2.725")).toBeTruthy();
    expect(within(lane.b).getByText("THIN")).toBeTruthy();

    // 8 大功能每一欄都與引擎一致（不只斷主數字）
    const r = computeRegret(DEMO_DATASET, "2:1", "PICK", "Azir", "Hwei");
    if (r === null) throw new Error("PICK regret 不應為 null");
    for (const tag of FUNCTION_TAGS) {
      const cells = cellsOf(TAG_LABEL[tag]);
      for (const [cell, plan] of [[cells.a, r.a], [cells.b, r.b]] as const) {
        const value = Number(plan.coverageAfter[tag].toFixed(3)).toString();
        const band = BAND_META[plan.bandsAfter[tag]].label;
        expect(within(cell).getByText(value)).toBeTruthy();
        expect(within(cell).getByText(band)).toBeTruthy();
        expect(BANDS.has(band)).toBe(true);
      }
    }
  });

  it("切到 BAN：Regret = 8.96、Plan B (Leona) costs less.、1.125", () => {
    renderDrawer();
    act(() => { fireEvent.click(screen.getByRole("button", { name: "BAN" })); });

    expect(screen.getByRole("button", { name: "BAN" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "PICK" }).getAttribute("aria-pressed")).toBe("false");

    // 切模式後 A/B 重設為 BAN 預設值
    expect((screen.getByLabelText("Plan A") as HTMLSelectElement).value).toBe("LeeSin");
    expect((screen.getByLabelText("Plan B") as HTMLSelectElement).value).toBe("Leona");

    expect(screen.getByText("Regret = 8.96")).toBeTruthy();
    expect(screen.getByText("Plan B (Leona) costs less.")).toBeTruthy();
    expect(screen.getAllByText("OppDebtBan").length).toBe(2);

    const engage = cellsOf("Engage");
    expect(within(engage.a).getByText("1.125")).toBeTruthy();
    expect(within(engage.a).getByText("CRITICAL")).toBeTruthy();

    const pick = cellsOf("Pick");
    expect(within(pick.a).getByText("1.7")).toBeTruthy();
    expect(within(pick.a).getByText("CRITICAL")).toBeTruthy();

    // BAN 模式 8 大功能兩欄都與引擎一致
    const r = computeRegret(DEMO_DATASET, "2:1", "BAN", "LeeSin", "Leona");
    if (r === null) throw new Error("BAN regret 不應為 null");
    for (const tag of FUNCTION_TAGS) {
      const cells = cellsOf(TAG_LABEL[tag]);
      for (const [cell, plan] of [[cells.a, r.a], [cells.b, r.b]] as const) {
        expect(within(cell).getByText(Number(plan.coverageAfter[tag].toFixed(3)).toString())).toBeTruthy();
        expect(within(cell).getByText(BAND_META[plan.bandsAfter[tag]].label)).toBeTruthy();
      }
    }
    const player = cellsOf("Player");
    expect(player.a.textContent).toBe(r.a.playerHandle);
    expect(player.b.textContent).toBe(r.b.playerHandle);
  });

  it("A/B 選同一隻 → Pick two different champions.", () => {
    renderDrawer();
    selectPlan("Plan B", "Azir");
    expect(screen.getByText("Pick two different champions.")).toBeTruthy();
    expect(screen.queryByText(/^Regret = /)).toBeNull();
  });

  it("對調 A/B → Regret = -41.98、Plan A (Hwei) costs less.", () => {
    renderDrawer();
    selectPlan("Plan A", "Hwei");
    selectPlan("Plan B", "Azir");
    expect(screen.getByText("Regret = -41.98")).toBeTruthy();
    expect(screen.getByText("Plan A (Hwei) costs less.")).toBeTruthy();

    const rEff = cellsOf("R_eff after");
    expect(rEff.a.textContent).toBe("1.70");
    expect(rEff.b.textContent).toBe("1.45");
  });

  it("Esc 與 Close compare 都會呼叫 onClose", () => {
    const { onClose } = renderDrawer();
    act(() => { fireEvent.keyDown(window, { key: "Escape" }); });
    expect(onClose).toHaveBeenCalledTimes(1);

    act(() => { fireEvent.click(screen.getByLabelText("Close compare")); });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("open=false 時 Esc 不會呼叫 onClose", () => {
    const onClose = vi.fn();
    render(<RegretDrawer open={false} onClose={onClose} />);
    act(() => { fireEvent.keyDown(window, { key: "Escape" }); });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("BO3 資料集（只留前 2 場、比分 1:1）渲染不崩", () => {
    const bo3 = {
      ...DEMO_DATASET,
      format: "BO3" as const,
      completedGames: DEMO_DATASET.completedGames.slice(0, 2),
    };
    act(() => { draftStore.setState({ dataset: bo3, scoreState: "1:1" }); });

    const { dialog } = renderDrawer();
    expect(dialog).toBeTruthy();
    expect(within(dialog).getByLabelText("Plan A")).toBeTruthy();
    expect(within(dialog).getByLabelText("Plan B")).toBeTruthy();
    // 不崩即可：可能顯示結果或提示訊息
    const hasResult = screen.queryByText(/^Regret = /) !== null;
    const hasHint = screen.queryByText("Pick two different champions.") !== null;
    expect(hasResult || hasHint).toBe(true);
  });

  it("initialKind=BAN 一開就是 BAN 模式", () => {
    renderDrawer("BAN");
    expect(screen.getByRole("button", { name: "BAN" }).getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByLabelText("Plan A") as HTMLSelectElement).value).toBe("LeeSin");
  });
});
