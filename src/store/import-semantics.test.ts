// importDataset 的語意驗證（跨欄相容：BO3／BO5 場數、系列已結束、Fearless 鎖定、重複 Ban）。
import { describe, expect, it } from "vitest";
import demoJson from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema, type SeriesDataset } from "../data/schema";
import { createDraftStore, createMemoryStorage } from "./useDraftStore";
import type { DraftState } from "./types";

/** 語意變體用：structuredClone 後經 schema 取得可寫的 SeriesDataset 型別 */
const variant = (): SeriesDataset => SeriesDatasetSchema.parse(structuredClone(demoJson));

/** 缺欄位用：允許 delete 的寬鬆型別 */
const loose = (): Record<string, unknown> => structuredClone(demoJson);

const newStore = () => createDraftStore(createMemoryStorage());

/** 失敗後 store 必須完全不動（同一個物件參考） */
function expectUntouched(store: ReturnType<typeof newStore>, before: DraftState) {
  const after = store.getState();
  expect(after.dataset).toBe(before.dataset);
  expect(after.overrides).toBe(before.overrides);
  expect(after.scoreState).toBe(before.scoreState);
  expect(after.isImported).toBe(false);
}

describe("importDataset 語意驗證", () => {
  it("合法 Demo（BO5、3 場、2:1）成功匯入", () => {
    const store = newStore();
    const r = store.getState().importDataset(variant());
    expect(r).toEqual({ ok: true });
    expect(store.getState().isImported).toBe(true);
    expect(store.getState().dataset.seriesId).toBe("demo-smb-apx-bo5");
  });

  it("合法 BO3（前 2 場）成功，比分改為由已完成場次推導（1:1）", () => {
    const store = newStore();
    expect(store.getState().scoreState).toBe("2:1");

    const bo3 = variant();
    bo3.format = "BO3";
    bo3.completedGames = bo3.completedGames.slice(0, 2);

    const r = store.getState().importDataset(bo3);
    expect(r).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("1:1");
  });

  it("規則 1：BO3 最多 2 場已完成場次", () => {
    const store = newStore();
    const before = store.getState();

    const bo3 = variant();
    bo3.format = "BO3";
    // 3 場：BLUE, RED, BLUE → 必然有一方 2 勝，故同時觸發規則 2
    const r = store.getState().importDataset(bo3);
    expect(r).toEqual({
      ok: false,
      issues: [
        "completedGames: BO3 allows at most 2 completed games",
        "completedGames: series already decided",
      ],
    });
    expectUntouched(store, before);
  });

  it("規則 2：系列已結束（BO5 一方 3 勝）不可匯入", () => {
    const store = newStore();
    const before = store.getState();

    const decided = variant();
    const g2 = decided.completedGames[1];
    if (!g2) throw new Error("Demo 應有第 2 場");
    g2.winner = "BLUE"; // BLUE 三場全勝

    const r = store.getState().importDataset(decided);
    expect(r).toEqual({ ok: false, issues: ["completedGames: series already decided"] });
    expectUntouched(store, before);
  });

  it("規則 3：currentBans 不可含 Fearless 已鎖定英雄", () => {
    const store = newStore();
    const before = store.getState();

    const locked = variant();
    locked.currentBans = ["KSante"]; // Game 1 BLUE 已選

    const r = store.getState().importDataset(locked);
    expect(r).toEqual({
      ok: false,
      issues: ["currentBans.0: KSante is already locked by Fearless"],
    });
    expectUntouched(store, before);
  });

  it("規則 4：currentBans 不可重複", () => {
    const store = newStore();
    const before = store.getState();

    const dup = variant();
    dup.currentBans = ["Leona", "Leona"];

    const r = store.getState().importDataset(dup);
    expect(r).toEqual({ ok: false, issues: ["currentBans.1: duplicate ban Leona"] });
    expectUntouched(store, before);
  });

  it("schema 失敗：刪掉 seriesId", () => {
    const store = newStore();
    const before = store.getState();

    const missing = loose();
    delete missing["seriesId"];

    const r = store.getState().importDataset(missing);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("應失敗");
    expect(r.issues.some((i) => i.startsWith("seriesId"))).toBe(true);
    expectUntouched(store, before);
  });

  it("schema 失敗：schemaVersion 改 2", () => {
    const store = newStore();
    const before = store.getState();

    const v2 = loose();
    v2["schemaVersion"] = 2;

    const r = store.getState().importDataset(v2);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("應失敗");
    expect(r.issues.some((i) => i.startsWith("schemaVersion"))).toBe(true);
    expectUntouched(store, before);
  });
});
