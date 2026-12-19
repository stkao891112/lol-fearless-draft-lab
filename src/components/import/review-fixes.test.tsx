// @vitest-environment happy-dom
// Block 08 DeepSeek 審查修正的回歸測試（#1 可持久化、#2 讀檔失敗、#3 過期請求、#4 快捷鍵穿透、#5 input 重置）
import { toast } from "sonner";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import demoJson from "../../data/demo-bo5-game4.json";
import { draftStore } from "../../store/useDraftStore";
import { useGlobalHotkeys } from "../ui/useGlobalHotkeys";
import { ImportDialog } from "./ImportDialog";

beforeEach(() => { draftStore.getState().resetDemo(); });
afterEach(() => { toast.dismiss(); cleanup(); });

function variant(mut: (d: Record<string, unknown>) => void, seriesId: string): Record<string, unknown> {
  const d: Record<string, unknown> = structuredClone(demoJson);
  d.seriesId = seriesId;
  mut(d);
  return d;
}

function deferredFile(): { file: File; resolve: (s: string) => void; reject: (e: Error) => void } {
  let resolve: (s: string) => void = () => {};
  let reject: (e: Error) => void = () => {};
  const p = new Promise<string>((res, rej) => { resolve = res; reject = rej; });
  const file = new File(["x"], "slow.json", { type: "application/json" });
  Object.defineProperty(file, "text", { value: () => p });
  return { file, resolve, reject };
}

const choose = (file: File) => {
  fireEvent.change(screen.getByLabelText("Choose JSON file"), { target: { files: [file] } });
};

describe("#1 匯入成功 = 可持久化", () => {
  it("我方池帶 BAN_BAIT → 拒絕，資料不變", () => {
    const before = draftStore.getState().dataset;
    const bad = variant(d => {
      const our = d.ourTeam as { players: { pool: { defaultTacticalTags?: string[] }[] }[] };
      const entry = our.players[0]?.pool[0];
      if (entry) entry.defaultTacticalTags = ["BAN_BAIT"];
    }, "blue-ban-bait");
    const r = draftStore.getState().importDataset(bad);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.some(i => i.startsWith("ourTeam.defaultTacticalTags: BAN_BAIT on "))).toBe(true);
    expect(draftStore.getState().dataset).toBe(before);
  });
  it("對手池帶 REVEAL_COST → 拒絕", () => {
    const bad = variant(d => {
      const opp = d.opponent as { players: { pool: { defaultTacticalTags?: string[] }[] }[] };
      const entry = opp.players[0]?.pool[0];
      if (entry) entry.defaultTacticalTags = ["REVEAL_COST"];
    }, "red-reveal");
    const r = draftStore.getState().importDataset(bad);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.some(i => i.startsWith("opponent.defaultTacticalTags: "))).toBe(true);
  });
});

describe("ImportDialog 非同步與鍵盤", () => {
  it("#2 讀檔失敗 → 顯示錯誤、不 unhandled rejection", async () => {
    render(<ImportDialog open onClose={() => {}} />);
    const d = deferredFile();
    choose(d.file);
    await act(async () => { d.reject(new Error("disk read failed")); await Promise.resolve(); });
    expect(await screen.findByText("Import failed — 1 issues. Your current data was kept.")).toBeTruthy();
    expect(screen.getByText("(root): Could not read file — disk read failed")).toBeTruthy();
  });

  it("#3 較舊的慢檔晚到 → 丟棄，不覆蓋較新的結果", async () => {
    const onClose = vi.fn();
    render(<ImportDialog open onClose={onClose} />);
    const slow = deferredFile();
    choose(slow.file);
    choose(new File(["{bad"], "b.json", { type: "application/json" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    await act(async () => { slow.resolve(JSON.stringify(variant(() => {}, "slow-A"))); await Promise.resolve(); });
    await waitFor(() => { expect(draftStore.getState().isImported).toBe(false); });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("#3 讀檔中按 Cancel → 不匯入", async () => {
    const { rerender } = render(<ImportDialog open onClose={() => {}} />);
    const slow = deferredFile();
    choose(slow.file);
    rerender(<ImportDialog open={false} onClose={() => {}} />);
    await act(async () => { slow.resolve(JSON.stringify(variant(() => {}, "late-import"))); await Promise.resolve(); });
    expect(draftStore.getState().isImported).toBe(false);
    expect(draftStore.getState().dataset.seriesId).not.toBe("late-import");
  });

  it("#4 對話框開著時 1–9／W 不穿透；有 aria-modal", () => {
    renderHook(() => { useGlobalHotkeys(); });
    render(<ImportDialog open onClose={() => {}} />);
    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
    const score = draftStore.getState().scoreState;
    fireEvent.keyDown(window, { key: "3" });
    fireEvent.keyDown(window, { key: "w" });
    expect(draftStore.getState().scoreState).toBe(score);
    expect(draftStore.getState().view).toBe("MAIN");
  });

  it("#5 選檔後 input.value 清空；開啟時焦點在 input", async () => {
    render(<ImportDialog open onClose={() => {}} />);
    const input = screen.getByLabelText("Choose JSON file");
    expect(document.activeElement).toBe(input);
    choose(new File(["{bad"], "b.json", { type: "application/json" }));
    await screen.findByRole("alert");
    expect(input instanceof HTMLInputElement && input.value).toBe("");
  });
});
