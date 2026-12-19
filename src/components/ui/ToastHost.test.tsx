// @vitest-environment happy-dom
// Block 05 T0：happy-dom 互動測試範本＋ToastHost（store.toasts → sonner）
import { StrictMode } from "react";
import { toast } from "sonner";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { ToastHost } from "./ToastHost";

beforeEach(() => { draftStore.getState().resetDemo(); });
afterEach(() => { toast.dismiss(); cleanup(); }); // sonner 佇列是模組全域，跨測試要清

describe("ToastHost", () => {
  it("互斥 toast 顯示文字，並從 store 移除", async () => {
    render(<StrictMode><ToastHost /></StrictMode>);
    act(() => {
      draftStore.getState().setStatus("RED", "LeeSin", "MUST_BAN");
      draftStore.getState().toggleTag("RED", "LeeSin", "BAN_BAIT");
    });
    expect(await screen.findByText("Ban Bait cleared Must Ban")).toBeTruthy();
    expect(await screen.findByText("Must Ban cleared Ban Bait")).toBeTruthy();
    expect(draftStore.getState().toasts).toEqual([]);
  });

  it("其他元件 toast()（自動 id）不會蓋掉 store toast", async () => {
    render(<ToastHost />);
    act(() => { toast("Copied to clipboard"); });
    act(() => { draftStore.getState().setStatus("RED", "LeeSin", "MUST_BAN"); });
    expect((await screen.findAllByText("Copied to clipboard")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText("Must Ban cleared Ban Bait")).length).toBeGreaterThan(0);
    // store toast 一律用字串 id（store-N），不可能與 sonner 自動數字 id 撞號
    const ids = toast.getHistory().filter(h => "title" in h && h.title === "Must Ban cleared Ban Bait").map(h => h.id);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(String(id)).toMatch(/^store-\d+$/);
  });
});
