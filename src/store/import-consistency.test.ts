// importDataset 的「匯入後一致性」回歸測試：
//  規格 1：匯入成功時 scoreState 一律由 completedGames 勝場推導（ourTeam = BLUE）
//  規格 2：completedGames[i].gameNumber 必須等於 i+1（重複／跳號／亂序都擋）
import { describe, expect, it } from "vitest";
import demoJson from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema, type SeriesDataset } from "../data/schema";
import { PERSIST_KEY } from "./types";
import { DEMO_DATASET, createDraftStore, createMemoryStorage } from "./useDraftStore";

const variant = (): SeriesDataset => SeriesDatasetSchema.parse(structuredClone(demoJson));

const newStore = () => createDraftStore(createMemoryStorage());

/** 只留前 n 場，並把 gameNumber 重編為 1..n（避開規格 2 的檢查） */
function renumbered(d: SeriesDataset, n: number): SeriesDataset {
  d.completedGames = d.completedGames.slice(0, n);
  d.completedGames.forEach((g, i) => { g.gameNumber = i + 1; });
  return d;
}

describe("規格 1：匯入後比分由 completedGames 推導", () => {
  it("Demo BO5（B,R,B）→ 2:1", () => {
    const store = newStore();
    expect(store.getState().importDataset(variant())).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("2:1");
  });

  it("先把比分改成別的值再匯入 → 仍被覆蓋成推導值", () => {
    const store = newStore();
    store.getState().setScore("0:2");
    expect(store.getState().scoreState).toBe("0:2");

    expect(store.getState().importDataset(variant())).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("2:1");
  });

  it("BO3 已完成 1 場由 RED 勝 → 0:1（不沿用舊比分）", () => {
    const store = newStore();
    store.getState().setScore("2:1");

    const bo3 = variant();
    bo3.format = "BO3";
    bo3.completedGames = bo3.completedGames.slice(1, 2); // 第 2 場：RED 勝
    renumbered(bo3, 1);

    expect(store.getState().importDataset(bo3)).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("0:1");
  });

  it("BO3 已完成 0 場 → 0:0", () => {
    const store = newStore();
    store.getState().setScore("1:0");

    const bo3 = variant();
    bo3.format = "BO3";
    bo3.completedGames = [];

    expect(store.getState().importDataset(bo3)).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("0:0");
  });

  it("BO5 已完成 2 場（B,R）→ 1:1", () => {
    const store = newStore();
    const bo5 = renumbered(variant(), 2);

    expect(store.getState().importDataset(bo5)).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("1:1");
  });
});

describe("規格 2：completedGames[i].gameNumber 必須等於 i+1", () => {
  it("重複（1,1,3）→ 失敗，訊息含欄位路徑", () => {
    const store = newStore();
    const before = store.getState();

    const dup = variant();
    const g1 = dup.completedGames[1];
    if (!g1) throw new Error("Demo 應有第 2 場");
    g1.gameNumber = 1;

    const r = store.getState().importDataset(dup);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("應失敗");
    expect(r.issues).toContain("completedGames.1.gameNumber: expected 2, got 1");
    expect(store.getState().dataset).toBe(before.dataset);
    expect(store.getState().isImported).toBe(false);
  });

  it("跳號（1,3,3）→ 失敗，訊息含欄位路徑", () => {
    const store = newStore();

    const gap = variant();
    const g1 = gap.completedGames[1];
    if (!g1) throw new Error("Demo 應有第 2 場");
    g1.gameNumber = 3;

    const r = store.getState().importDataset(gap);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("應失敗");
    expect(r.issues).toContain("completedGames.1.gameNumber: expected 2, got 3");
  });

  it("亂序（2,1,3）→ 失敗，兩個欄位都被指出", () => {
    const store = newStore();

    const shuffled = variant();
    const g0 = shuffled.completedGames[0];
    const g1 = shuffled.completedGames[1];
    if (!g0 || !g1) throw new Error("Demo 應有前兩場");
    g0.gameNumber = 2;
    g1.gameNumber = 1;

    const r = store.getState().importDataset(shuffled);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("應失敗");
    expect(r.issues).toContain("completedGames.0.gameNumber: expected 1, got 2");
    expect(r.issues).toContain("completedGames.1.gameNumber: expected 2, got 1");
  });

  it("合法 1,2,3 → 通過", () => {
    const store = newStore();
    expect(store.getState().importDataset(variant())).toEqual({ ok: true });
  });

  it("BO3 合法 1,2 → 通過", () => {
    const store = newStore();
    const bo3 = variant();
    bo3.format = "BO3";
    renumbered(bo3, 2);

    expect(store.getState().importDataset(bo3)).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("1:1");
  });

  it("BO3 亂序（2,1）→ 失敗", () => {
    const store = newStore();
    const bo3 = variant();
    bo3.format = "BO3";
    renumbered(bo3, 2);
    const g0 = bo3.completedGames[0];
    const g1 = bo3.completedGames[1];
    if (!g0 || !g1) throw new Error("應有前兩場");
    g0.gameNumber = 2;
    g1.gameNumber = 1;

    const r = store.getState().importDataset(bo3);
    expect(r.ok).toBe(false);
    if (r.ok) throw new Error("應失敗");
    expect(r.issues).toContain("completedGames.0.gameNumber: expected 1, got 2");
    expect(r.issues).toContain("completedGames.1.gameNumber: expected 2, got 1");
  });
});

describe("persist 還原時也檢查 gameNumber（Block 09 DeepSeek 審查）", () => {
  it("存檔中的匯入資料 gameNumber 倒序（3,2,1）→ 視為損毀，回到 Demo", () => {
    const storage = createMemoryStorage();
    const bad = structuredClone(DEMO_DATASET);
    bad.completedGames.reverse();
    const state = { scoreState: "2:1", overrides: createDraftStore().getState().overrides, view: "MAIN", isImported: true, dataset: bad };
    storage.setItem(PERSIST_KEY, JSON.stringify({ state, version: 0 }));
    const store = createDraftStore(storage);
    expect(store.getState().isImported).toBe(false);
    expect(store.getState().dataset).toBe(DEMO_DATASET);
  });
});
