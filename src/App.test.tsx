// @vitest-environment happy-dom
// Block 06 T0：App 依 view 切換畫面；W／P／M 在任何畫面都有效（全域快捷鍵移到 App 層）
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "./App";
import { draftStore } from "./store/useDraftStore";

const press = (key: string) => act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key })); });

describe("App view 切換", () => {
  afterEach(() => { cleanup(); act(() => draftStore.getState().resetDemo()); });

  it("W → War Room、P → Prep、M → Main；離開 Main 後快捷鍵仍有效", () => {
    render(<App />);
    expect(screen.queryByTestId("war-room")).toBeNull();
    press("w");
    expect(screen.getByTestId("war-room")).toBeTruthy();
    press("p");
    expect(screen.getByTestId("prep-sheet")).toBeTruthy();
    press("3");
    expect(draftStore.getState().scoreState).not.toBe("2:1");
    press("m");
    expect(screen.queryByTestId("prep-sheet")).toBeNull();
  });
});

describe("Esc 回 Main（§5.5）", () => {
  afterEach(() => { cleanup(); act(() => draftStore.getState().resetDemo()); });
  it("War Room／Prep 按 Esc 回 Main；Main 下 Esc 不改 view", () => {
    render(<App />);
    press("Escape");
    expect(draftStore.getState().view).toBe("MAIN");
    press("w"); press("Escape");
    expect(draftStore.getState().view).toBe("MAIN");
    press("p"); press("Escape");
    expect(draftStore.getState().view).toBe("MAIN");
  });
});
