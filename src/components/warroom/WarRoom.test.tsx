// @vitest-environment happy-dom
// Block 06 T1：90-Second War Room（docs/02 §5.3）計時器與三張卡。
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { WarRoom } from "./WarRoom";

const press = (key: string) =>
  act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })); });
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const timer = () => screen.getByTestId("war-room-timer");
const textOf = (testId: string) => screen.getByTestId(testId).textContent ?? "";

beforeEach(() => {
  vi.useFakeTimers();
  draftStore.getState().resetDemo();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  act(() => { draftStore.getState().resetDemo(); });
});

describe("WarRoom 計時器", () => {
  it("預設 90 秒；Space 開始 → 00:30 琥珀 → 00:10 紅＋脈動 → 歸零 TIME；R 回到 01:30 且停止", () => {
    render(<WarRoom />);
    expect(textOf("war-room-timer")).toBe("01:30");

    press(" ");
    advance(60_000);
    expect(textOf("war-room-timer")).toBe("00:30");
    expect(timer().className).toContain("text-hold");

    advance(20_000);
    expect(textOf("war-room-timer")).toBe("00:10");
    expect(timer().className).toContain("text-bankrupt");
    expect(timer().className).toContain("animate-pulse");

    advance(10_000);
    expect(textOf("war-room-timer")).toBe("TIME — LOCK YOUR DECISION");

    press("r");
    expect(textOf("war-room-timer")).toBe("01:30");
    advance(5_000); // R 之後是停止狀態
    expect(textOf("war-room-timer")).toBe("01:30");
  });

  it("Space 再按一次會暫停（前進 5 秒時間不變）", () => {
    render(<WarRoom />);
    press(" ");
    press(" ");
    advance(5_000);
    expect(textOf("war-room-timer")).toBe("01:30");
  });

  it("焦點在 input 時 Space 不啟動", () => {
    render(
      <>
        <WarRoom />
        <input data-testid="probe" />
      </>,
    );
    const input = screen.getByTestId("probe");
    input.focus();
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    });
    advance(5_000);
    expect(textOf("war-room-timer")).toBe("01:30");
  });
});

describe("WarRoom 三張卡", () => {
  it("Demo 2:1：LEONA / 81.26 / Engage & Frontline / DOUBLE BANKRUPTCY / Marrow / HOLD AZIR / BASTION", () => {
    render(<WarRoom />);

    expect(textOf("war-room-ban-name")).toBe("LEONA");
    expect(textOf("war-room-ban-score")).toBe("81.26");
    expect(textOf("war-room-ban-blast")).toBe("Engage & Frontline");
    expect(textOf("war-room-ban-bankruptcy")).toContain("DOUBLE BANKRUPTCY");
    expect(textOf("war-room-ban-zero-comfort")).toBe("Marrow: 0 Comfort");

    expect(textOf("war-room-pick-kind")).toBe("HOLD");
    expect(textOf("war-room-pick-name")).toBe("AZIR");
    expect(textOf("war-room-pick-debt")).toBe("Debt 71.17");
    expect(textOf("war-room-pick-instead")).toBe("Play instead: HWEI (+23.11 net)");

    expect(textOf("war-room-protect-name")).toBe("BASTION (TOP)");
    expect(textOf("war-room-protect-comfort")).toBe("1.85 comfort left");
    expect(textOf("war-room-protect-flex")).toBe("Don't flex Aurora away from Bastion.");
  });

  it("setScore(\"1:2\") 後卡 2 變 UNLOCK · Debt 16.95 · +88.82 net", () => {
    render(<WarRoom />);
    act(() => { draftStore.getState().setScore("1:2"); });

    expect(textOf("war-room-pick-kind")).toBe("UNLOCK");
    expect(textOf("war-room-pick-name")).toBe("AZIR");
    expect(textOf("war-room-pick-debt")).toBe("Debt 16.95");
    expect(textOf("war-room-pick-net")).toBe("+88.82 net");
  });
});
