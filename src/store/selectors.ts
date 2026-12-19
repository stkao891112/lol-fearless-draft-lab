// 衍生資料（docs/02 §7）：evaluateSeries + attachReasons 以 selector + useMemo 計算，不存進 store。
// 不放進 evaluateSeries.ts：attachReasons 判定「0:0 翻轉」時會呼叫 evaluateSeries，放進去會無限遞迴。
import { useMemo } from "react";
import type { OverrideMap, ScoreState, SeriesDataset } from "../data/schema";
import { evaluateSeries } from "../engine/evaluateSeries";
import { attachReasons, selectWarRoom } from "../engine/reasons";
import type { EvaluatedSeries, WarRoomCards } from "../engine/types";
import { buildPrepSheetData, type PrepSheetData } from "../engine/prep";
import type { DraftState } from "./types";
import { useDraftStore } from "./useDraftStore";

export function computeSeries(
  dataset: SeriesDataset, scoreState: ScoreState, overrides: OverrideMap,
): EvaluatedSeries {
  return attachReasons(dataset, evaluateSeries(dataset, scoreState, overrides), overrides);
}

export function computeFromState(s: Pick<DraftState, "dataset" | "scoreState" | "overrides">): EvaluatedSeries {
  return computeSeries(s.dataset, s.scoreState, s.overrides);
}

/** React：輸入三項任一變動才重算 */
export function useEvaluatedSeries(): EvaluatedSeries {
  const dataset = useDraftStore(s => s.dataset);
  const scoreState = useDraftStore(s => s.scoreState);
  const overrides = useDraftStore(s => s.overrides);
  return useMemo(() => computeSeries(dataset, scoreState, overrides), [dataset, scoreState, overrides]);
}

export function useWarRoom(): WarRoomCards {
  const series = useEvaluatedSeries();
  return useMemo(() => selectWarRoom(series), [series]);
}

/** Block 06：Coach Prep Sheet 資料（docs/02 §5.4）。generatedAt 於 mount 時固定，避免每次重算時間跳動 */
export function computePrepSheet(
  s: Pick<DraftState, "dataset" | "scoreState" | "overrides">, generatedAt: string,
): PrepSheetData {
  const series = computeFromState(s);
  return buildPrepSheetData(s.dataset, s.overrides, series,
    fs => computeSeries(s.dataset, fs, s.overrides), generatedAt);
}

export function usePrepSheet(generatedAt: string): PrepSheetData {
  const dataset = useDraftStore(s => s.dataset);
  const scoreState = useDraftStore(s => s.scoreState);
  const overrides = useDraftStore(s => s.overrides);
  return useMemo(() => computePrepSheet({ dataset, scoreState, overrides }, generatedAt),
    [dataset, scoreState, overrides, generatedAt]);
}
