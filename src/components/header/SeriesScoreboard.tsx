// T1 實作（MiniMax）。T0 stub：保留 export 名稱與無 props 的簽名。
// docs/02 §5.2 主戰情室頂部前兩行：標題／比分／場次／賽制＋模式切換、比分按鈕列＋Import／Reset Demo。
import { useState } from "react";
import { useDraftStore } from "../../store/useDraftStore";
import { ImportDialog } from "../import/ImportDialog";
import type { View } from "../../store/types";
import { gameNumberOf, scoresFor } from "../ui/constants";

const VIEW_BUTTONS: readonly { view: View; label: string }[] = [
  { view: "MAIN", label: "Main Board" },
  { view: "WAR_ROOM", label: "90s War Room" },
  { view: "PREP", label: "Prep" },
];

export function SeriesScoreboard() {
  const format = useDraftStore((s) => s.dataset.format);
  const ourTag = useDraftStore((s) => s.dataset.ourTeam.tag);
  const oppTag = useDraftStore((s) => s.dataset.opponent.tag);
  const scoreState = useDraftStore((s) => s.scoreState);
  const view = useDraftStore((s) => s.view);
  const setScore = useDraftStore((s) => s.setScore);
  const setView = useDraftStore((s) => s.setView);
  const resetDemo = useDraftStore((s) => s.resetDemo);
  const [importOpen, setImportOpen] = useState(false);

  const scores = scoresFor(format);
  const gameNumber = gameNumberOf(scoreState);
  const [ours = "0", theirs = "0"] = scoreState.split(":");

  // 全域快捷鍵（1–9、W／P／M）已移到 App 層 useGlobalHotkeys，切到 War Room／Prep 仍有效。

  const handleReset = () => {
    if (window.confirm("Reset to demo series? Saved changes will be cleared.")) {
      resetDemo();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {/* 第 1 行 */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-sm font-bold tracking-widest text-text">FEARLESS DRAFT LAB</span>
        <span className="text-sm font-semibold tabular-nums text-text">
          {`${ourTag} ${ours} : ${theirs} ${oppTag}`}
        </span>
        <span className="text-sm tabular-nums text-muted">{`Game ${gameNumber}`}</span>
        <span className="text-sm text-muted">{format}</span>
        <div className="ml-auto flex items-center gap-1" role="group" aria-label="View mode">
          {VIEW_BUTTONS.map((b) => {
            const active = view === b.view;
            return (
              <button
                key={b.view}
                type="button"
                aria-pressed={active}
                onClick={() => setView(b.view)}
                className={`rounded border px-2 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-text bg-text/10 text-text"
                    : "border-line bg-bg text-muted hover:text-text"
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 第 2 行 */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-xs font-semibold tracking-wider text-muted">Score:</span>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Series score">
          {scores.map((s) => {
            const active = s === scoreState;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={active}
                onClick={() => setScore(s)}
                className={`rounded border px-1.5 py-0.5 text-xs font-semibold tabular-nums transition-colors ${
                  active
                    ? "border-text bg-text/10 text-text"
                    : "border-line bg-bg text-muted hover:text-text"
                }`}
              >
                {active ? `●${s}` : s}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => { setImportOpen(true); }}
            className="rounded border border-line bg-bg px-2 py-1 text-xs font-semibold text-muted hover:text-text"
          >
            Import
          </button>
          <ImportDialog open={importOpen} onClose={() => { setImportOpen(false); }} />
          <button
            type="button"
            onClick={handleReset}
            className="rounded border border-line bg-bg px-2 py-1 text-xs font-semibold text-muted hover:text-text"
          >
            Reset Demo
          </button>
        </div>
      </div>
    </div>
  );
}
