// Block 06 T0：Coach Prep Sheet 資料（docs/02 §5.4）。純函式，UI 只排版、Markdown 只格式化。
// ⑤ Score-State Flips 需要用其他比分重算，所以這裡接受 compute 函式（由 store/selectors 的 computeSeries 傳入），
// 避免 engine 反向 import store。
import type { OverrideMap, ScoreState, SeriesDataset, TacticalTag } from "../data/schema";
import { FUNCTION_TAGS } from "./constants";
import { resolveOverrides } from "./context";
import { previewRedAfterBan } from "./preview";
import { TAG_LABEL, selectWarRoom } from "./reasons";
import type { CoverageBand, EvaluatedSeries, WarRoomCards } from "./types";

/** ⑤ 試算比分：BO5 用 1:2、2:2；BO3 用映射等價的 0:1、1:1（BO3_SCORE_MAP：0:1→1:2、1:1→2:2） */
export const PREP_FLIP_STATES: Record<SeriesDataset["format"], readonly ScoreState[]> = {
  BO5: ["1:2", "2:2"], BO3: ["0:1", "1:1"],
};
export const FORMULA_VERSION = "v1";
const EPS = 1e-9;

export interface PrepSheetData {
  header: {
    blueTag: string; redTag: string; gameNumber: number; scoreState: ScoreState;
    generatedAt: string;           // 由呼叫端傳入（ISO），方便測試固定
    dataSource: SeriesDataset["source"]; formulaVersion: string;
  };
  /** ① 前 3 名 Ban（依 banList 順序）＋ Bait Watch */
  banPlan: {
    top: { championId: string; name: string; oppDebtBan: number; pinned: boolean; headline: string }[];
    baitWatch: { championId: string; name: string; counterHint: string | null }[];
  };
  /** ② 我方：各 decision 依 netPickScore 由高到低（hold 依 draftDebt 由高到低） */
  picks: {
    playNow: { championId: string; name: string; netPickScore: number }[];
    hold: { championId: string; name: string; draftDebt: number }[];
    conditional: { championId: string; name: string; netPickScore: number }[];
  };
  /** ③ */
  protect: { playerHandle: string; rEff: number; flexChampionName: string | null; headline: string };
  /** ④ 8 列，依 FUNCTION_TAGS 順序；redAfterBan 為 Ban 掉 banList 第 1 名後（無 Ban 時等於 red） */
  matrix: { tag: string; label: string; blue: number; red: number; redAfterBan: number;
            blueBand: CoverageBand; redBand: CoverageBand; redAfterBanBand: CoverageBand }[];
  /** ⑤ 依 PREP_FLIP_STATES[format] 順序；allDebtZero 在無候選時為 false */
  flips: { scoreState: ScoreState; pick: (NonNullable<WarRoomCards["pick"]> & { name: string }) | null;
           allDebtZero: boolean }[];
  /** ⑥ resolveOverrides 後所有生效覆寫（含資料預設 defaultTacticalTags，docs/02 §4.1／§5.4 範例即如此）。
   *  只列有英雄的群組，順序固定：Must Ban, Reveal Cost, Draft Insurance, Ban Bait, Comfort, Backup, Ignore */
  overrides: { label: string; names: string[] }[];
}

type Compute = (scoreState: ScoreState) => EvaluatedSeries;

export function buildPrepSheetData(
  dataset: SeriesDataset, overrides: Partial<OverrideMap> | undefined,
  series: EvaluatedSeries, compute: Compute, generatedAt: string,
): PrepSheetData {
  const nameOf = (id: string): string => dataset.champions.find(c => c.id === id)?.name ?? id;
  const ov = resolveOverrides(dataset, overrides);
  const s = series.scoreState;

  // ① Ban plan
  const top = series.banList.slice(0, 3).map(b => {
    const c = series.oppChampions.find(x => x.championId === b.championId);
    if (c === undefined) throw new Error(`banList ${b.championId} 不在 oppChampions`);
    return { championId: b.championId, name: nameOf(b.championId), oppDebtBan: c.oppDebtBan ?? 0,
             pinned: b.pinned, headline: c.reasons?.headline ?? "" };
  });
  const baitWatch = series.baitWatch.map(b => {
    const hint = ov.RED[b.championId]?.counterHint;
    return { championId: b.championId, name: nameOf(b.championId),
             counterHint: hint !== undefined && hint !== "" ? hint : null };
  });

  // ②
  const our = series.ourChampions;
  const net = (x: { netPickScore?: number }): number => x.netPickScore ?? 0;
  const playNow = our.filter(c => c.decision === "PLAY_NOW").sort((a, b) => net(b) - net(a))
    .map(c => ({ championId: c.championId, name: nameOf(c.championId), netPickScore: net(c) }));
  const hold = our.filter(c => c.decision === "HOLD_FOR_LATER")
    .sort((a, b) => (b.draftDebt ?? 0) - (a.draftDebt ?? 0))
    .map(c => ({ championId: c.championId, name: nameOf(c.championId), draftDebt: c.draftDebt ?? 0 }));
  const conditional = our.filter(c => c.decision === "CONDITIONAL").sort((a, b) => net(b) - net(a))
    .map(c => ({ championId: c.championId, name: nameOf(c.championId), netPickScore: net(c) }));

  // ③
  const wr = selectWarRoom(series);
  const player = dataset.ourTeam.players.find(p => p.id === wr.protect.playerId);
  const protect = {
    playerHandle: player?.handle ?? wr.protect.playerId,
    rEff: wr.protect.rEff,
    flexChampionName: wr.protect.flexChampionId === null ? null : nameOf(wr.protect.flexChampionId),
    headline: wr.protect.headline,
  };

  // ④
  const first = series.banList[0];
  const after = first === undefined ? null : previewRedAfterBan(dataset, overrides, first.championId);
  const matrix = FUNCTION_TAGS.map(t => ({
    tag: t, label: TAG_LABEL[t],
    blue: series.blue.coverage[t], red: series.red.coverage[t],
    redAfterBan: after?.coverage[t] ?? series.red.coverage[t],
    blueBand: series.blue.bands[t], redBand: series.red.bands[t],
    redAfterBanBand: after?.bands[t] ?? series.red.bands[t],
  }));

  // ⑤
  const flips = PREP_FLIP_STATES[dataset.format].map(fs => {
    const fsSeries = compute(fs);
    const p = selectWarRoom(fsSeries).pick;
    return {
      scoreState: fs,
      pick: p === null ? null : { ...p, name: nameOf(p.championId) },
      allDebtZero: fsSeries.ourChampions.length > 0 && fsSeries.ourChampions.every(c => Math.abs(c.draftDebt ?? 0) < EPS),
    };
  });

  // ⑥
  const groups: { label: string; match: (o: { status: string | null; tags: TacticalTag[] }) => boolean }[] = [
    { label: "Must Ban", match: o => o.status === "MUST_BAN" },
    { label: "Reveal Cost", match: o => o.tags.includes("REVEAL_COST") },
    { label: "Draft Insurance", match: o => o.tags.includes("DRAFT_INSURANCE") },
    { label: "Ban Bait", match: o => o.tags.includes("BAN_BAIT") },
    { label: "Comfort", match: o => o.status === "COMFORT" },
    { label: "Backup", match: o => o.status === "BACKUP" },
    { label: "Ignore", match: o => o.status === "IGNORE" },
  ];
  const entries = [...Object.entries(ov.BLUE), ...Object.entries(ov.RED)];
  const overrideGroups = groups.map(g => ({
    label: g.label,
    names: [...new Set(entries.filter(([, o]) => g.match(o)).map(([id]) => nameOf(id)))],
  })).filter(g => g.names.length > 0);

  return {
    header: {
      blueTag: dataset.ourTeam.tag, redTag: dataset.opponent.tag,
      gameNumber: Number(s[0]) + Number(s[2]) + 1, scoreState: s,
      generatedAt, dataSource: dataset.source, formulaVersion: FORMULA_VERSION,
    },
    banPlan: { top, baitWatch },
    picks: { playNow, hold, conditional },
    protect,
    matrix,
    flips,
    overrides: overrideGroups,
  };
}
