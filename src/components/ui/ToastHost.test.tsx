// @vitest-environment happy-dom
// Block 05 T0：happy-dom 互動測試範本＋ToastHost（store.toasts → sonner）
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { ToastHost } from "./ToastHost";

beforeEach(() => { draftStore.getState().resetDemo(); });
afterEach(() => { cleanup(); });

describe("ToastHost", () => {
  it("互斥 toast 顯示文字，並從 store 移除", async () => {
    render(<ToastHost />);
    act(() => {
      draftStore.getState().setStatus("RED", "LeeSin", "MUST_BAN");
      draftStore.getState().toggleTag("RED", "LeeSin", "BAN_BAIT");
    });
    expect(await screen.findByText("Ban Bait cleared Must Ban")).toBeTruthy();
    expect(draftStore.getState().toasts).toEqual([]);
  });
});
