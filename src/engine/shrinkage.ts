// T2 實作｜docs/02 §3.1、§3.2（Vol／Perf）
// 介面由 T0 定案，不可改函式名稱與參數；實作時刪除 throw。
import {
  LOW_SAMPLE_MAX_EXCLUSIVE,
  PERF_FLOOR,
  PERF_SPAN,
  SHRINK_PRIOR_GAMES,
  SHRINK_PRIOR_WINS,
  VOL_LOG_BASE_GAMES,
  clamp,
} from "./constants";

/** §3.1 WR_shrunk(w, n) = (w + 2.5) / (n + 5) */
export function shrunkWinRate(wins: number, games: number): number {
  return (wins + SHRINK_PRIOR_WINS) / (games + SHRINK_PRIOR_GAMES);
}

/** §3.2 Vol(n) = 100 · min(1, ln(1+n) / ln 13)；n = 0 時回傳 0 */
export function volume(games: number): number {
  if (games <= 0) return 0;
  const ratio = Math.log(1 + games) / Math.log(1 + VOL_LOG_BASE_GAMES);
  return 100 * Math.min(1, ratio);
}

/** §3.2 Perf(w,n) = 100 · clamp01((WR_shrunk − 0.35) / 0.40) */
export function performance(wins: number, games: number): number {
  const wr = shrunkWinRate(wins, games);
  return 100 * clamp((wr - PERF_FLOOR) / PERF_SPAN, 0, 1);
}

/** §3.1 0 < n < 3 */
export function isLowSample(games: number): boolean {
  return games > 0 && games < LOW_SAMPLE_MAX_EXCLUSIVE;
}
