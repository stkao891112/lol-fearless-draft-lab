// Zustand Store 實作（docs/02 §7、§4.1、§5.6）
// 介面合約見 src/store/types.ts（不得修改）。
import { createStore } from "zustand/vanilla";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { useStore } from "zustand";
import { z } from "zod";
import demoJson from "../data/demo-bo5-game4.json";
import {
  ChampionOverrideSchema,
  ScoreStateSchema,
  SeriesDatasetSchema,
  type ChampionOverride,
  type OverrideStatus,
  type ScoreState,
  type SeriesDataset,
  type Side,
} from "../data/schema";
import { buildDefaultOverrides } from "../engine/context";
import { BO3_SCORE_MAP } from "../engine/constants";
import {
  PERSIST_KEY,
  TOAST_TEXT,
  type DraftState,
  type PersistedState,
  type Toast,
  type View,
} from "./types";

// ── 預設資料 ─────────────────────────────────────────────
export const DEMO_DATASET: SeriesDataset = SeriesDatasetSchema.parse(demoJson);

const DEFAULT_SCORE: ScoreState = "2:1";
const DEFAULT_VIEW: View = "MAIN";

// ── 持久化驗證（§5.6 降級） ───────────────────────────────
const OverrideSideSchema = z.record(z.string(), ChampionOverrideSchema);

export const PersistedStateSchema = z
  .object({
    scoreState: ScoreStateSchema,
    overrides: z.object({ BLUE: OverrideSideSchema, RED: OverrideSideSchema }),
    view: z.enum(["MAIN", "WAR_ROOM", "PREP"]),
    isImported: z.boolean(),
    dataset: SeriesDatasetSchema.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.isImported && v.dataset === undefined) {
      ctx.addIssue({ code: "custom", message: "isImported=true 時必須有 dataset" });
    }
    const dataset = v.isImported && v.dataset !== undefined ? v.dataset : DEMO_DATASET;
    dataset.completedGames.forEach((g, i) => {
      if (g.gameNumber !== i + 1) {
        ctx.addIssue({ code: "custom", message: `completedGames.${i}.gameNumber: expected ${i + 1}, got ${g.gameNumber}` });
      }
    });
    if (!isScoreValidFor(dataset, v.scoreState)) {
      ctx.addIssue({ code: "custom", message: `比分 ${v.scoreState} 不適用 ${dataset.format}` });
    }
    for (const issue of overrideIssues(dataset, v.overrides)) ctx.addIssue({ code: "custom", message: issue });
  });

/** BO3 只接受 BO3_SCORE_MAP 的 4 種比分（resolveScoreState 對其他比分會拋錯） */
export function isScoreValidFor(dataset: SeriesDataset, s: ScoreState): boolean {
  return dataset.format === "BO5" || BO3_SCORE_MAP[s] !== undefined;
}

/** §4.1 語意檢查：已知英雄、陣營限制、MUST_BAN 與 BAN_BAIT 不得並存 */
function overrideIssues(
  dataset: SeriesDataset, overrides: Record<Side, Record<string, ChampionOverride>>,
): string[] {
  const known = new Set(dataset.champions.map(c => c.id));
  const out: string[] = [];
  for (const side of ["BLUE", "RED"] as const) {
    for (const [id, ov] of Object.entries(overrides[side])) {
      if (!known.has(id)) out.push(`${side}.${id}: 未知英雄`);
      if (side === "BLUE" && (ov.status === "MUST_BAN" || ov.tags.includes("BAN_BAIT")))
        out.push(`${side}.${id}: MUST_BAN／BAN_BAIT 只限 RED`);
      if (side === "RED" && (ov.tags.includes("REVEAL_COST") || ov.tags.includes("DRAFT_INSURANCE")))
        out.push(`${side}.${id}: REVEAL_COST／DRAFT_INSURANCE 只限 BLUE`);
      if (ov.status === "MUST_BAN" && ov.tags.includes("BAN_BAIT"))
        out.push(`${side}.${id}: MUST_BAN 與 BAN_BAIT 不得並存`);
    }
  }
  return out;
}

const EnvelopeSchema = z.object({ state: z.unknown(), version: z.literal(0) });

// ── 記憶體 storage（Node 測試環境沒有 localStorage） ───────
export function createMemoryStorage(): StateStorage {
  const map = new Map<string, string>();
  return {
    getItem: (name) => map.get(name) ?? null,
    setItem: (name, value) => {
      map.set(name, value);
    },
    removeItem: (name) => {
      map.delete(name);
    },
  };
}

function isPromiseLike<T>(v: T | PromiseLike<T>): v is PromiseLike<T> {
  return typeof v === "object" && v !== null && "then" in v && typeof v.then === "function";
}

// ── 工廠 ────────────────────────────────────────────────
export function createDraftStore(storage?: StateStorage) {
  const base = storage ?? createMemoryStorage();
  let corrupted = false;

  /** 讀檔＋驗證；任何失敗都標記 corrupted 並回傳 null（不往外拋錯） */
  const read = (raw: string | null): string | null => {
    if (raw === null) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      corrupted = true;
      return null;
    }
    const envelope = EnvelopeSchema.safeParse(parsed);
    if (!envelope.success) {
      corrupted = true;
      return null;
    }
    const state = PersistedStateSchema.safeParse(envelope.data.state);
    if (!state.success) {
      corrupted = true;
      return null;
    }
    return JSON.stringify({ state: state.data, version: 0 });
  };

  const wrapped: StateStorage = {
    getItem: (name) => {
      const raw = base.getItem(name);
      if (isPromiseLike(raw)) return Promise.resolve(raw).then(read);
      return read(raw);
    },
    setItem: (name, value) => base.setItem(name, value),
    removeItem: (name) => base.removeItem(name),
  };

  let nextToastId = 1;
  const makeToast = (message: string, kind: Toast["kind"]): Toast => ({
    id: nextToastId++,
    message,
    kind,
  });

  let applyReset: () => void = () => {};
  let applyCorruptionReset: () => void = () => {};

  const store = createStore<DraftState>()(
    persist<DraftState, [], [], PersistedState>(
      (set, get) => {
        const setOverride = (
          side: Side,
          championId: string,
          update: (prev: ChampionOverride) => { next: ChampionOverride; toast: string | null },
        ) => {
          const current = get();
          const prev: ChampionOverride = current.overrides[side][championId] ?? {
            status: null,
            tags: [],
          };
          const { next, toast } = update(prev);
          set({
            overrides: {
              ...current.overrides,
              [side]: { ...current.overrides[side], [championId]: next },
            },
            toasts: toast === null ? current.toasts : [...current.toasts, makeToast(toast, "info")],
          });
        };

        applyReset = () => {
          set({
            dataset: DEMO_DATASET,
            scoreState: DEFAULT_SCORE,
            overrides: buildDefaultOverrides(DEMO_DATASET),
            view: DEFAULT_VIEW,
            selectedChampion: null,
            compare: { a: null, b: null, kind: "PICK" },
            isImported: false,
            toasts: [],
          });
        };

        applyCorruptionReset = () => {
          applyReset();
          set({ toasts: [makeToast(TOAST_TEXT.storageReset, "warning")] });
        };

        return {
          dataset: DEMO_DATASET,
          scoreState: DEFAULT_SCORE,
          overrides: buildDefaultOverrides(DEMO_DATASET),
          view: DEFAULT_VIEW,
          selectedChampion: null,
          compare: { a: null, b: null, kind: "PICK" },
          isImported: false,
          toasts: [],

          setScore: (s) => {
            if (!isScoreValidFor(get().dataset, s)) return; // BO3 不支援的比分：不變更
            set({ scoreState: s });
          },

          setStatus: (side, championId, status) => {
            if (status === "MUST_BAN" && side !== "RED") return;
            setOverride(side, championId, (prev) => {
              let tags = prev.tags;
              let toast: string | null = null;
              if (status === "MUST_BAN" && prev.tags.includes("BAN_BAIT")) {
                tags = prev.tags.filter((t) => t !== "BAN_BAIT");
                toast = TOAST_TEXT.mustBanClearedBanBait;
              }
              return { next: { ...prev, status, tags }, toast };
            });
          },

          toggleTag: (side, championId, tag) => {
            if (tag === "BAN_BAIT" && side !== "RED") return;
            if ((tag === "REVEAL_COST" || tag === "DRAFT_INSURANCE") && side !== "BLUE") return;
            setOverride(side, championId, (prev) => {
              if (prev.tags.includes(tag)) {
                return { next: { ...prev, tags: prev.tags.filter((t) => t !== tag) }, toast: null };
              }
              let status: OverrideStatus | null = prev.status;
              let toast: string | null = null;
              if (tag === "BAN_BAIT" && prev.status === "MUST_BAN") {
                status = null;
                toast = TOAST_TEXT.banBaitClearedMustBan;
              }
              return { next: { ...prev, status, tags: [...prev.tags, tag] }, toast };
            });
          },

          importDataset: (json) => {
            const parsed = SeriesDatasetSchema.safeParse(json);
            if (!parsed.success) {
              return {
                ok: false,
                issues: parsed.error.issues.map(
                  (i) => `${i.path.length > 0 ? i.path.map(String).join(".") : "(root)"}: ${i.message}`,
                ),
              };
            }
            const data = parsed.data;
            const semantic: string[] = [];
            const maxCompleted = data.format === "BO5" ? 4 : 2;
            if (data.completedGames.length > maxCompleted) {
              semantic.push(
                `completedGames: ${data.format} allows at most ${maxCompleted} completed games`,
              );
            }
            const winsNeeded = data.format === "BO5" ? 3 : 2;
            const wins = { BLUE: 0, RED: 0 };
            for (const g of data.completedGames) wins[g.winner] += 1;
            if (wins.BLUE >= winsNeeded || wins.RED >= winsNeeded) {
              semantic.push("completedGames: series already decided");
            }
            // gameNumber 必須依陣列順序連續 1,2,3…（重複、跳號、亂序都擋）
            data.completedGames.forEach((g, i) => {
              if (g.gameNumber !== i + 1) {
                semantic.push(`completedGames.${i}.gameNumber: expected ${i + 1}, got ${g.gameNumber}`);
              }
            });
            const locked = new Set(
              data.completedGames.flatMap((g) => [...g.bluePicks, ...g.redPicks]),
            );
            const seenBans = new Set<string>();
            data.currentBans.forEach((id, i) => {
              if (locked.has(id)) semantic.push(`currentBans.${i}: ${id} is already locked by Fearless`);
              if (seenBans.has(id)) semantic.push(`currentBans.${i}: duplicate ban ${id}`);
              seenBans.add(id);
            });
            // 成功匯入必須等於「可持久化」：預設覆寫要通過 PersistedStateSchema 的同一套檢查（DeepSeek B08 #1）
            const defaults = buildDefaultOverrides(data);
            if (overrideIssues(data, defaults).length > 0) {
              for (const side of ["BLUE", "RED"] as const) {
                for (const [id, ov] of Object.entries(defaults[side])) {
                  if (side === "BLUE" && ov.tags.includes("BAN_BAIT"))
                    semantic.push(`ourTeam.defaultTacticalTags: BAN_BAIT on ${id} is only allowed for the opponent`);
                  if (side === "RED" && (ov.tags.includes("REVEAL_COST") || ov.tags.includes("DRAFT_INSURANCE")))
                    semantic.push(`opponent.defaultTacticalTags: REVEAL_COST/DRAFT_INSURANCE on ${id} are only allowed for our team`);
                }
              }
              if (semantic.length === 0) semantic.push("(root): default overrides failed validation");
            }
            if (semantic.length > 0) return { ok: false, issues: semantic };

            // 比分一律由已完成場次推導（ourTeam 固定 BLUE）；推導值不合法才 fallback "0:0"
            const derived = ScoreStateSchema.safeParse(`${wins.BLUE}:${wins.RED}`);
            const nextScore: ScoreState =
              derived.success && isScoreValidFor(data, derived.data) ? derived.data : "0:0";

            set({
              dataset: data,
              overrides: defaults,
              isImported: true,
              selectedChampion: null,
              compare: { a: null, b: null, kind: "PICK" },
              scoreState: nextScore,
            });
            return { ok: true };
          },

          resetDemo: () => {
            applyReset();
            base.removeItem(PERSIST_KEY); // 在 set 之後清，確保 storage 真的是空的（§4.1 清空 localStorage）
          },

          setView: (v) => set({ view: v }),

          selectChampion: (sel) => set({ selectedChampion: sel }),

          dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
        };
      },
      {
        name: PERSIST_KEY,
        storage: createJSONStorage<PersistedState>(() => wrapped),
        partialize: (s): PersistedState => {
          const persisted: PersistedState = {
            scoreState: s.scoreState,
            overrides: s.overrides,
            view: s.view,
            isImported: s.isImported,
          };
          return s.isImported ? { ...persisted, dataset: s.dataset } : persisted;
        },
        merge: (persistedState, currentState) => {
          if (persistedState === undefined || persistedState === null) return currentState;
          const parsed = PersistedStateSchema.safeParse(persistedState);
          if (!parsed.success) {
            corrupted = true;
            return currentState;
          }
          const p = parsed.data;
          return {
            ...currentState,
            scoreState: p.scoreState,
            overrides: p.overrides,
            view: p.view,
            isImported: p.isImported,
            dataset: p.isImported && p.dataset !== undefined ? p.dataset : DEMO_DATASET,
          };
        },
        onRehydrateStorage: () => () => {
          if (!corrupted) return;
          corrupted = false;
          applyCorruptionReset();
        },
      },
    ),
  );

  return store;
}

// ── React Hook ──────────────────────────────────────────
const browserStorage: StateStorage | undefined =
  typeof window !== "undefined" && window.localStorage ? window.localStorage : undefined;

export const draftStore = createDraftStore(browserStorage);

export function useDraftStore(): DraftState;
export function useDraftStore<T>(selector: (state: DraftState) => T): T;
export function useDraftStore<T>(selector?: (state: DraftState) => T): DraftState | T {
  const select: (state: DraftState) => DraftState | T = selector ?? ((s: DraftState) => s);
  return useStore(draftStore, select);
}
