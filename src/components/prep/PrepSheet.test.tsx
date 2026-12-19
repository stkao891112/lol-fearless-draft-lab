// @vitest-environment happy-dom
// Block 06：Coach Prep Sheet 畫面（docs/02 §5.4）
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computePrepSheet } from "../../store/selectors";
import { draftStore } from "../../store/useDraftStore";
import { PrepSheet } from "./PrepSheet";
import { toPrepMarkdown } from "./prepMarkdown";

const AT = "2027-01-01T14:05:00.000Z";

/** 測試端獨立算出的本地時間 YYYY-MM-DD HH:mm（不 import 實作） */
const LOCAL_MINUTE = (() => {
  const d = new Date(AT);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    + ` ${pad(d.getHours())}:${pad(d.getMinutes())}`;
})();

function stubClipboard(value: unknown): void {
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    writable: true,
    value,
  });
}

const expectedMarkdown = (): string =>
  toPrepMarkdown(computePrepSheet(draftStore.getState(), AT));

beforeEach(() => {
  draftStore.getState().resetDemo();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(AT));
});

afterEach(() => {
  cleanup();
  act(() => { draftStore.getState().resetDemo(); });
  Reflect.deleteProperty(window.navigator, "clipboard");
  vi.useRealTimers();
});

describe("PrepSheet", () => {
  it("標題、對戰與產生時間", () => {
    render(<PrepSheet />);
    const root = screen.getByTestId("prep-sheet");
    expect(root.textContent).toContain("FEARLESS DRAFT LAB — COACH PREP SHEET");
    expect(root.textContent).toContain("SMB vs APX · Game 4 · Score 2:1");
    expect(root.textContent).toContain(
      `Generated ${LOCAL_MINUTE} · Data: DEMO_FICTIONAL · Formula v1`,
    );
  });

  it("工具列三個按鈕", () => {
    render(<PrepSheet />);
    expect(screen.getByRole("button", { name: "Copy Markdown" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Print" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Back to Main Board" })).toBeTruthy();
  });

  it("① BAN PLAN", () => {
    render(<PrepSheet />);
    expect(screen.getByTestId("prep-ban-plan").textContent)
      .toBe("#1 Leona 81.26 (DOUBLE BANKRUPTCY) · #2 Zeri · #3 LeBlanc");
    expect(screen.getByTestId("prep-bait-watch").textContent)
      .toBe("Bait Watch: Lee Sin → Counter ready: Poppy");
  });

  it("② OUR PICKS", () => {
    render(<PrepSheet />);
    expect(screen.getByTestId("prep-play-now").textContent).toBe("PLAY NOW: Hwei (+23.11)");
    expect(screen.getByTestId("prep-hold").textContent).toBe("HOLD: Azir (Debt 71.17)");
    expect(screen.getByTestId("prep-conditional").textContent)
      .toBe("CONDITIONAL: Wukong, Jarvan IV, Xayah …");
  });

  it("③ PROTECT", () => {
    render(<PrepSheet />);
    expect(screen.getByTestId("prep-protect").textContent)
      .toBe("Bastion (1.85) · Don't flex Aurora away");
  });

  it("④ FUNCTION MATRIX：8 列，每欄數字與燈號文字", () => {
    render(<PrepSheet />);
    const rows = screen.getAllByTestId(/^prep-matrix-row-/);
    expect(rows).toHaveLength(8);

    const engage = screen.getByTestId("prep-matrix-row-ENGAGE");
    expect(engage.textContent).toContain("Engage");
    expect(engage.textContent).toContain("3.75");
    expect(engage.textContent).toContain("1.63");
    expect(engage.textContent).toContain("0.88");
    expect(engage.textContent).toContain("BANKRUPT");

    const frontline = screen.getByTestId("prep-matrix-row-FRONTLINE");
    expect(frontline.textContent).toContain("Frontline");
    expect(frontline.textContent).toContain("BANKRUPT");

    const header = screen.getByTestId("prep-sheet").textContent ?? "";
    expect(header).toContain("Function");
    expect(header).toContain("APX after #1 ban");
  });

  it("⑤ SCORE-STATE FLIPS", () => {
    render(<PrepSheet />);
    expect(screen.getByTestId("prep-flip-1:2").textContent).toBe("If 1:2 → Unlock Azir (+88.82)");
    expect(screen.getByTestId("prep-flip-2:2").textContent).toBe("If 2:2 → all debt = 0");
  });

  it("⑥ COACH OVERRIDES", () => {
    render(<PrepSheet />);
    expect(screen.getByTestId("prep-overrides").textContent)
      .toBe("Reveal Cost: Aurora · Draft Insurance: Poppy · Ban Bait: Lee Sin");
  });

  it("⑦ NOTES 空白底線＋免責聲明", () => {
    render(<PrepSheet />);
    expect(screen.getByTestId("prep-notes")).toBeTruthy();
    expect(screen.getByTestId("prep-sheet").textContent).toContain(
      "Fearless Draft Lab isn't endorsed by Riot Games and doesn't reflect the views or opinions"
      + " of Riot Games or anyone officially involved in producing or managing Riot Games properties.",
    );
  });

  it("Copy Markdown：clipboard 成功 → writeText 呼叫一次且參數等於 toPrepMarkdown", async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    stubClipboard({ writeText });
    render(<PrepSheet />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy Markdown" }));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(expectedMarkdown());
    expect(screen.getByText("Copied")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Copy Markdown：clipboard reject → 對話框＋textarea", async () => {
    const writeText = vi.fn((_text: string) => Promise.reject(new Error("denied")));
    stubClipboard({ writeText });
    render(<PrepSheet />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy Markdown" }));
    });
    expect(screen.getByRole("dialog")).toBeTruthy();
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox");
    expect(textarea.value).toContain("Leona");
    expect(textarea.readOnly).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Copy Markdown：沒有 navigator.clipboard → 對話框", async () => {
    stubClipboard(undefined);
    render(<PrepSheet />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy Markdown" }));
    });
    expect(screen.getByRole("dialog")).toBeTruthy();
    const textarea = screen.getByRole<HTMLTextAreaElement>("textbox");
    expect(textarea.value).toContain("Leona");
  });

  it("Back to Main Board → setView('MAIN')", () => {
    render(<PrepSheet />);
    fireEvent.click(screen.getByRole("button", { name: "Back to Main Board" }));
    expect(draftStore.getState().view).toBe("MAIN");
  });
});
