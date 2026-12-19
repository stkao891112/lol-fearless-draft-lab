import { describe, expect, it } from "vitest";
import { z } from "zod";
import { SeriesDatasetSchema, type SeriesDataset } from "../data/schema";
import { buildDefaultOverrides } from "../engine/context";
import { PERSIST_KEY } from "./types";
import {
  createDraftStore,
  createMemoryStorage,
  DEMO_DATASET,
  PersistedStateSchema,
} from "./useDraftStore";

type MemoryStorage = ReturnType<typeof createMemoryStorage>;

const cloneDemo = (): SeriesDataset =>
  SeriesDatasetSchema.parse(JSON.parse(JSON.stringify(DEMO_DATASET)));

const readRaw = (storage: MemoryStorage): string => {
  const raw = storage.getItem(PERSIST_KEY);
  if (typeof raw !== "string") throw new Error("storage 內容不是字串");
  return raw;
};

const readEnvelope = (storage: MemoryStorage): { state: unknown } =>
  z.object({ state: z.unknown() }).parse(JSON.parse(readRaw(storage)));

const persistedStateOf = (storage: MemoryStorage) =>
  PersistedStateSchema.parse(readEnvelope(storage).state);

describe("useDraftStore 預設值", () => {
  it("7 項預設值逐一斷言", () => {
    const store = createDraftStore(createMemoryStorage());
    const s = store.getState();
    expect(s.dataset).toBe(DEMO_DATASET);
    expect(s.scoreState).toBe("2:1");
    expect(s.overrides).toEqual(buildDefaultOverrides(DEMO_DATASET));
    expect(s.view).toBe("MAIN");
    expect(s.selectedChampion).toBeNull();
    expect(s.compare).toEqual({ a: null, b: null, kind: "PICK" });
    expect(s.isImported).toBe(false);
    expect(s.toasts).toEqual([]);
  });

  it("RED LeeSin 預設帶 BAN_BAIT 與 counterHint Poppy", () => {
    const store = createDraftStore(createMemoryStorage());
    expect(store.getState().overrides.RED["LeeSin"]).toEqual({
      status: null,
      tags: ["BAN_BAIT"],
      counterHint: "Poppy",
    });
  });
});

describe("§4.1 MUST_BAN ↔ BAN_BAIT 互斥", () => {
  it("先 BAN_BAIT 後 MUST_BAN → 移除 BAN_BAIT 並 toast", () => {
    const store = createDraftStore(createMemoryStorage());
    store.getState().setStatus("RED", "LeeSin", "MUST_BAN");
    const s = store.getState();
    expect(s.overrides.RED["LeeSin"]).toEqual({
      status: "MUST_BAN",
      tags: [],
      counterHint: "Poppy",
    });
    expect(s.toasts).toEqual([
      { id: 1, message: "Must Ban cleared Ban Bait", kind: "info" },
    ]);
  });

  it("先 MUST_BAN 後 BAN_BAIT → 清 MUST_BAN 並 toast", () => {
    const store = createDraftStore(createMemoryStorage());
    // Nidalee 預設無標籤
    store.getState().setStatus("RED", "Nidalee", "MUST_BAN");
    store.getState().toggleTag("RED", "Nidalee", "BAN_BAIT");
    const s = store.getState();
    expect(s.overrides.RED["Nidalee"]).toEqual({ status: null, tags: ["BAN_BAIT"] });
    expect(s.toasts).toEqual([
      { id: 1, message: "Ban Bait cleared Must Ban", kind: "info" },
    ]);
  });

  it("關閉標籤不 toast；status=null 清除", () => {
    const store = createDraftStore(createMemoryStorage());
    store.getState().toggleTag("RED", "LeeSin", "BAN_BAIT");
    expect(store.getState().overrides.RED["LeeSin"]).toEqual({
      status: null,
      tags: [],
      counterHint: "Poppy",
    });
    expect(store.getState().toasts).toEqual([]);

    store.getState().setStatus("RED", "LeeSin", "MUST_BAN");
    store.getState().setStatus("RED", "LeeSin", null);
    expect(store.getState().overrides.RED["LeeSin"]).toEqual({
      status: null,
      tags: [],
      counterHint: "Poppy",
    });
  });

  it("setStatus 不會動到 tags 與 counterHint", () => {
    const store = createDraftStore(createMemoryStorage());
    store.getState().setStatus("RED", "LeeSin", "COMFORT");
    expect(store.getState().overrides.RED["LeeSin"]).toEqual({
      status: "COMFORT",
      tags: ["BAN_BAIT"],
      counterHint: "Poppy",
    });
    expect(store.getState().toasts).toEqual([]);
  });
});

describe("§4.1 陣營限制", () => {
  it("BLUE 設 MUST_BAN 不變更且無 toast", () => {
    const store = createDraftStore(createMemoryStorage());
    const before = store.getState().overrides;
    store.getState().setStatus("BLUE", "LeeSin", "MUST_BAN");
    expect(store.getState().overrides).toBe(before);
    expect(store.getState().toasts).toEqual([]);
  });

  it("BLUE 開 BAN_BAIT 不變更且無 toast", () => {
    const store = createDraftStore(createMemoryStorage());
    const before = store.getState().overrides;
    store.getState().toggleTag("BLUE", "LeeSin", "BAN_BAIT");
    expect(store.getState().overrides).toBe(before);
    expect(store.getState().toasts).toEqual([]);
  });

  it("RED 開 REVEAL_COST 不變更且無 toast", () => {
    const store = createDraftStore(createMemoryStorage());
    const before = store.getState().overrides;
    store.getState().toggleTag("RED", "LeeSin", "REVEAL_COST");
    expect(store.getState().overrides).toBe(before);
    expect(store.getState().toasts).toEqual([]);
  });

  it("RED 開 DRAFT_INSURANCE 不變更且無 toast", () => {
    const store = createDraftStore(createMemoryStorage());
    const before = store.getState().overrides;
    store.getState().toggleTag("RED", "LeeSin", "DRAFT_INSURANCE");
    expect(store.getState().overrides).toBe(before);
    expect(store.getState().toasts).toEqual([]);
  });

  it("BLUE 可開 REVEAL_COST／DRAFT_INSURANCE", () => {
    const store = createDraftStore(createMemoryStorage());
    store.getState().toggleTag("BLUE", "Azir", "REVEAL_COST");
    store.getState().toggleTag("BLUE", "Azir", "DRAFT_INSURANCE");
    expect(store.getState().overrides.BLUE["Azir"]?.tags).toEqual([
      "REVEAL_COST",
      "DRAFT_INSURANCE",
    ]);
    expect(store.getState().toasts).toEqual([]);
  });
});

describe("immutable 更新", () => {
  it("更新覆寫不修改舊物件", () => {
    const store = createDraftStore(createMemoryStorage());
    const before = store.getState().overrides;
    const beforeEntry = before.RED["LeeSin"];
    store.getState().setStatus("RED", "LeeSin", "MUST_BAN");
    const after = store.getState().overrides;
    expect(after).not.toBe(before);
    expect(after.RED).not.toBe(before.RED);
    expect(beforeEntry).toEqual({ status: null, tags: ["BAN_BAIT"], counterHint: "Poppy" });
  });
});

describe("persist", () => {
  it("只寫入 PersistedState 欄位；isImported=false 時沒有 dataset", () => {
    const storage = createMemoryStorage();
    const store = createDraftStore(storage);
    store.getState().setScore("1:2");
    const envelope = z
      .object({ state: z.record(z.string(), z.unknown()) })
      .parse(readEnvelope(storage));
    expect(Object.keys(envelope.state).sort()).toEqual([
      "isImported",
      "overrides",
      "scoreState",
      "view",
    ]);
    expect(envelope.state["scoreState"]).toBe("1:2");
    expect(envelope.state["isImported"]).toBe(false);
    expect(envelope.state["view"]).toBe("MAIN");
  });

  it("正常存檔可讀回且沒有 toast", () => {
    const storage = createMemoryStorage();
    const a = createDraftStore(storage);
    a.getState().setScore("2:2");
    a.getState().setStatus("RED", "Nidalee", "MUST_BAN");
    a.getState().setView("WAR_ROOM");

    const b = createDraftStore(storage);
    const s = b.getState();
    expect(s.scoreState).toBe("2:2");
    expect(s.view).toBe("WAR_ROOM");
    expect(s.overrides.RED["Nidalee"]).toEqual({ status: "MUST_BAN", tags: [] });
    expect(s.isImported).toBe(false);
    expect(s.dataset).toBe(DEMO_DATASET);
    expect(s.toasts).toEqual([]);
  });
});

describe("§5.6 localStorage 損毀降級", () => {
  const expectReset = (storage: ReturnType<typeof createMemoryStorage>) => {
    const store = createDraftStore(storage);
    const s = store.getState();
    expect(s.dataset).toBe(DEMO_DATASET);
    expect(s.scoreState).toBe("2:1");
    expect(s.overrides).toEqual(buildDefaultOverrides(DEMO_DATASET));
    expect(s.view).toBe("MAIN");
    expect(s.isImported).toBe(false);
    expect(s.toasts).toEqual([
      { id: 1, message: "Saved state was invalid and has been reset.", kind: "warning" },
    ]);
    // 壞掉的存檔被覆寫成乾淨預設
    const clean = persistedStateOf(storage);
    expect(clean.scoreState).toBe("2:1");
    expect(clean.isImported).toBe(false);
    expect(clean.dataset).toBeUndefined();
    expect(clean.view).toBe("MAIN");
  };

  it("非 JSON 字串", () => {
    const storage = createMemoryStorage();
    storage.setItem(PERSIST_KEY, "{not json at all");
    expectReset(storage);
  });

  it("Zod 驗證不過（scoreState: 9:9）", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      PERSIST_KEY,
      JSON.stringify({
        state: {
          scoreState: "9:9",
          overrides: { BLUE: {}, RED: {} },
          view: "MAIN",
          isImported: false,
        },
        version: 0,
      }),
    );
    expectReset(storage);
  });

  it("isImported=true 但缺 dataset", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      PERSIST_KEY,
      JSON.stringify({
        state: {
          scoreState: "2:1",
          overrides: { BLUE: {}, RED: {} },
          view: "MAIN",
          isImported: true,
        },
        version: 0,
      }),
    );
    expectReset(storage);
  });
});

describe("importDataset", () => {
  it("失敗：issues 格式正確且狀態不變", () => {
    const storage = createMemoryStorage();
    const store = createDraftStore(storage);
    const before = store.getState();

    const bad = cloneDemo();
    bad.ourTeam.side = "RED";
    const r1 = store.getState().importDataset(bad);
    expect(r1).toEqual({
      ok: false,
      issues: ["(root): ourTeam.side 必須為 BLUE、opponent.side 必須為 RED"],
    });

    const bad2 = cloneDemo();
    const p1 = bad2.ourTeam.players[1];
    const p0 = bad2.ourTeam.players[0];
    if (p1 && p0) p1.role = p0.role;
    const r2 = store.getState().importDataset(bad2);
    expect(r2).toEqual({ ok: false, issues: ["ourTeam: 五個位置必須各一人"] });

    expect(store.getState().dataset).toBe(before.dataset);
    expect(store.getState().overrides).toBe(before.overrides);
    expect(store.getState().isImported).toBe(false);
    expect(store.getState().toasts).toEqual([]);
  });

  it("成功：isImported=true 且 persist 寫入 dataset", () => {
    const storage = createMemoryStorage();
    const store = createDraftStore(storage);
    const next = cloneDemo();
    next.seriesId = "imported-series";

    const r = store.getState().importDataset(next);
    expect(r).toEqual({ ok: true });

    const s = store.getState();
    expect(s.isImported).toBe(true);
    expect(s.dataset.seriesId).toBe("imported-series");
    expect(s.overrides).toEqual(buildDefaultOverrides(s.dataset));
    expect(s.selectedChampion).toBeNull();

    const persisted = persistedStateOf(storage);
    expect(persisted.isImported).toBe(true);
    expect(persisted.dataset?.seriesId).toBe("imported-series");

    const reopened = createDraftStore(storage);
    expect(reopened.getState().isImported).toBe(true);
    expect(reopened.getState().dataset.seriesId).toBe("imported-series");
    expect(reopened.getState().toasts).toEqual([]);
  });
});

describe("resetDemo / setView / dismissToast", () => {
  it("resetDemo 還原預設並覆寫 storage", () => {
    const storage = createMemoryStorage();
    const store = createDraftStore(storage);
    store.getState().setScore("0:2");
    store.getState().setStatus("RED", "Nidalee", "MUST_BAN");
    store.getState().setView("PREP");

    store.getState().resetDemo();
    const s = store.getState();
    expect(s.dataset).toBe(DEMO_DATASET);
    expect(s.scoreState).toBe("2:1");
    expect(s.overrides).toEqual(buildDefaultOverrides(DEMO_DATASET));
    expect(s.view).toBe("MAIN");
    expect(s.isImported).toBe(false);
    expect(s.toasts).toEqual([]);

    expect(storage.getItem(PERSIST_KEY)).toBeNull();
  });

  it("setView 照字面；toast id 單調遞增且可 dismiss", () => {
    const store = createDraftStore(createMemoryStorage());
    store.getState().setView("WAR_ROOM");
    expect(store.getState().view).toBe("WAR_ROOM");

    store.getState().setStatus("RED", "LeeSin", "MUST_BAN");
    store.getState().toggleTag("RED", "LeeSin", "BAN_BAIT");
    expect(store.getState().toasts).toEqual([
      { id: 1, message: "Must Ban cleared Ban Bait", kind: "info" },
      { id: 2, message: "Ban Bait cleared Must Ban", kind: "info" },
    ]);

    store.getState().dismissToast(1);
    expect(store.getState().toasts).toEqual([
      { id: 2, message: "Ban Bait cleared Must Ban", kind: "info" },
    ]);
  });
});
