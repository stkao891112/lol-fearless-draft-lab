// Block 05 T0：selectChampion action（開／關 Evidence Card），不持久化
import { describe, expect, it } from "vitest";
import demo from "../data/demo-bo5-game4.json";
import { PERSIST_KEY } from "./types";
import { createDraftStore } from "./useDraftStore";

function memStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    raw: m,
  };
}

describe("selectChampion", () => {
  it("設定與清除 selectedChampion", () => {
    const store = createDraftStore(memStorage());
    store.getState().selectChampion({ side: "RED", championId: "Leona" });
    expect(store.getState().selectedChampion).toEqual({ side: "RED", championId: "Leona" });
    store.getState().selectChampion(null);
    expect(store.getState().selectedChampion).toBeNull();
  });

  it("selectedChampion 不寫入 localStorage", () => {
    const s = memStorage();
    const store = createDraftStore(s);
    store.getState().selectChampion({ side: "BLUE", championId: "Azir" });
    store.getState().setScore("1:2"); // 觸發一次持久化
    const saved = s.raw.get(PERSIST_KEY) ?? "";
    expect(saved).toContain("1:2");
    expect(saved).not.toContain("selectedChampion");
  });

  it("resetDemo 會清掉 selectedChampion", () => {
    const store = createDraftStore(memStorage());
    store.getState().selectChampion({ side: "BLUE", championId: "Azir" });
    store.getState().resetDemo();
    expect(store.getState().selectedChampion).toBeNull();
  });

  it("importDataset 成功後清掉 selectedChampion", () => {
    const store = createDraftStore(memStorage());
    store.getState().selectChampion({ side: "BLUE", championId: "Azir" });
    expect(store.getState().importDataset(demo).ok).toBe(true);
    expect(store.getState().selectedChampion).toBeNull();
  });
});
