// Block 03 審查修正（T5 DeepSeek 抓到的 B1～B4 ＋ §5.6 卡 3 0 Comfort 優先）
import { describe, expect, it } from "vitest";
import type { SeriesDataset } from "../data/schema";
import { attachReasons, selectWarRoom } from "../engine/reasons";
import { evaluateSeries } from "../engine/evaluateSeries";
import { computeFromState } from "./selectors";
import { PERSIST_KEY, TOAST_TEXT } from "./types";
import { DEMO_DATASET, createDraftStore, createMemoryStorage } from "./useDraftStore";

const BO3: SeriesDataset = { ...DEMO_DATASET, format: "BO3", completedGames: DEMO_DATASET.completedGames.slice(0, 2) };

function storeWith(state: unknown, version: unknown = 0, omitVersion = false) {
  const storage = createMemoryStorage();
  storage.setItem(PERSIST_KEY, JSON.stringify(omitVersion ? { state } : { state, version }));
  return createDraftStore(storage);
}

const validState = () => ({
  scoreState: "1:2", overrides: createDraftStore().getState().overrides, view: "MAIN", isImported: false,
});

describe("B1：BO3 比分相容", () => {
  it("匯入 BO3 時 2:1 不適用 → 比分改為推導值 1:1，selector 不拋錯", () => {
    const store = createDraftStore();
    expect(store.getState().importDataset(BO3)).toEqual({ ok: true });
    expect(store.getState().scoreState).toBe("1:1");
    expect(() => computeFromState(store.getState())).not.toThrow();
  });
  it("BO3 下 setScore(\"2:1\") 不變更；setScore(\"1:0\") 可用", () => {
    const store = createDraftStore();
    store.getState().importDataset(BO3);
    store.getState().setScore("2:1");
    expect(store.getState().scoreState).toBe("1:1");
    store.getState().setScore("1:0");
    expect(store.getState().scoreState).toBe("1:0");
  });
  it("存檔為 BO3 資料＋2:1 → 視為損毀", () => {
    const store = storeWith({ ...validState(), scoreState: "2:1", isImported: true, dataset: BO3 });
    expect(store.getState().scoreState).toBe("2:1");
    expect(store.getState().dataset).toBe(DEMO_DATASET);
    expect(store.getState().toasts.map(t => t.message)).toEqual([TOAST_TEXT.storageReset]);
  });
});

describe("B2：覆寫語意驗證", () => {
  const cases: [string, (o: ReturnType<typeof validState>["overrides"]) => void][] = [
    ["未知英雄", o => { o.BLUE["NotAChampion"] = { status: "IGNORE", tags: [] }; }],
    ["MUST_BAN＋BAN_BAIT 並存", o => { o.RED["LeeSin"] = { status: "MUST_BAN", tags: ["BAN_BAIT"] }; }],
    ["BLUE MUST_BAN", o => { o.BLUE["Azir"] = { status: "MUST_BAN", tags: [] }; }],
    ["RED REVEAL_COST", o => { o.RED["Leona"] = { status: null, tags: ["REVEAL_COST"] }; }],
  ];
  it.each(cases)("%s → 重設 Demo＋toast", (_n, mutate) => {
    const s = validState();
    const overrides = structuredClone(s.overrides);
    mutate(overrides);
    const store = storeWith({ ...s, overrides });
    expect(store.getState().scoreState).toBe("2:1");
    expect(store.getState().toasts.map(t => t.message)).toEqual([TOAST_TEXT.storageReset]);
  });
  it("合法存檔照常讀回、沒有 toast", () => {
    const store = storeWith(validState());
    expect(store.getState().scoreState).toBe("1:2");
    expect(store.getState().toasts).toEqual([]);
  });
});

describe("B3：版本號", () => {
  it.each([[99], ["0"], [null]])("version=%s → 重設＋toast", v => {
    const store = storeWith(validState(), v);
    expect(store.getState().scoreState).toBe("2:1");
    expect(store.getState().toasts.map(t => t.message)).toEqual([TOAST_TEXT.storageReset]);
  });
  it("缺 version 欄位 → 重設＋toast", () => {
    const store = storeWith(validState(), 0, true);
    expect(store.getState().scoreState).toBe("2:1");
    expect(store.getState().toasts.map(t => t.message)).toEqual([TOAST_TEXT.storageReset]);
  });
});

describe("B4：resetDemo 清空 storage", () => {
  it("匯入後 resetDemo → storage 為 null、回到 Demo", () => {
    const storage = createMemoryStorage();
    const store = createDraftStore(storage);
    store.getState().importDataset(BO3);
    store.getState().resetDemo();
    expect(storage.getItem(PERSIST_KEY)).toBeNull();
    expect(store.getState().dataset).toBe(DEMO_DATASET);
    expect(store.getState().isImported).toBe(false);
  });
});

describe("§5.6：War Room 卡 3 優先 0 Comfort Left 選手", () => {
  it("把 Vale 全部降為 BACKUP → Protect 改指向 Vale", () => {
    const overrides = createDraftStore().getState().overrides;
    const blue = { ...overrides.BLUE };
    for (const id of ["Xayah", "Lucian"]) blue[id] = { status: "BACKUP", tags: [] };
    const o = { ...overrides, BLUE: blue };
    const series = attachReasons(DEMO_DATASET, evaluateSeries(DEMO_DATASET, "2:1", o), o);
    const war = selectWarRoom(series);
    expect(war.protect.playerId).toBe("smb-bot");
    expect(war.protect.headline.startsWith("Protect Vale: thinnest pool on our side (")).toBe(true);
  });
});
