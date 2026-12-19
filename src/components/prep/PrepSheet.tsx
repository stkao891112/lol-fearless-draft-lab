// Block 06：Coach Prep Sheet（docs/02 §5.4）。資料一律 usePrepSheet(generatedAt)；簽名固定：無 props。
import { useEffect, useMemo, useRef, useState } from "react";
import { fmt2 } from "../../engine/reasons";
import type { CoverageBand } from "../../engine/types";
import { usePrepSheet } from "../../store/selectors";
import { useDraftStore } from "../../store/useDraftStore";
import {
  PREP_BAND_WORD,
  PREP_DISCLAIMER,
  PREP_TITLE,
  prepBaitWatchText,
  prepBanPlanText,
  prepConditionalText,
  prepFlipText,
  prepGeneratedLine,
  prepHoldText,
  prepMatchupLine,
  prepOverridesText,
  prepPlayNowText,
  prepProtectText,
  toPrepMarkdown,
} from "./prepMarkdown";
import "./prepPrint.css";

/** 畫面燈號顏色（Tailwind 需字面 class）；列印時由 prepPrint.css 改成框線＋文字 */
const BAND_CLS: Record<CoverageBand, string> = {
  BANKRUPT: "text-bankrupt",
  CRITICAL_1_BAN_RISK: "text-critical",
  THIN: "text-thin",
  HEALTHY: "text-healthy",
};

function Band({ band }: { band: CoverageBand }) {
  return (
    <span
      data-band={band}
      className={`prep-band ml-1 inline-block whitespace-nowrap text-[10px] font-semibold leading-4 ${BAND_CLS[band]}`}
    >
      {PREP_BAND_WORD[band]}
    </span>
  );
}

function MatrixCell({ value, band }: { value: number; band: CoverageBand }) {
  return (
    <td className="text-xs">
      <span className="tabular-nums">{fmt2(value)}</span>
      <Band band={band} />
    </td>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <h2 className="text-xs font-bold tracking-wide text-muted uppercase">{children}</h2>
  );
}

export function PrepSheet() {
  const [generatedAt] = useState(() => new Date().toISOString());
  const data = usePrepSheet(generatedAt);
  const setView = useDraftStore((s) => s.setView);
  const md = useMemo(() => toPrepMarkdown(data), [data]);

  const [copied, setCopied] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!dialogOpen) return;
    const el = textareaRef.current;
    if (el !== null) el.select();
  }, [dialogOpen]);

  const handleCopy = async (): Promise<void> => {
    const clipboard = typeof navigator === "undefined" ? undefined : navigator.clipboard;
    if (clipboard === undefined) {
      setDialogOpen(true);
      return;
    }
    try {
      await clipboard.writeText(md);
      setCopied(true);
    } catch {
      setDialogOpen(true);
    }
  };

  const baitWatch = prepBaitWatchText(data);

  return (
    <section
      data-testid="prep-sheet"
      className="prep-sheet mx-auto flex w-full max-w-[191mm] flex-col gap-2 px-4 py-4 text-text"
    >
      <div className="prep-toolbar print:hidden flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => { void handleCopy(); }}
          className="rounded border border-line px-2 py-1 text-xs font-semibold hover:bg-text/10"
        >
          Copy Markdown
        </button>
        <button
          type="button"
          onClick={() => { window.print(); }}
          className="rounded border border-line px-2 py-1 text-xs font-semibold hover:bg-text/10"
        >
          Print
        </button>
        <button
          type="button"
          onClick={() => { setView("MAIN"); }}
          className="rounded border border-line px-2 py-1 text-xs font-semibold hover:bg-text/10"
        >
          Back to Main Board
        </button>
        {copied && <span role="status" className="text-xs font-semibold text-play">Copied</span>}
      </div>

      <header className="border-b border-line pb-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h1 className="text-sm font-bold tracking-wide">{PREP_TITLE}</h1>
          <span className="text-xs font-semibold">{prepMatchupLine(data)}</span>
        </div>
        <p className="text-[11px] text-muted">{prepGeneratedLine(data)}</p>
      </header>

      {/* ① BAN PLAN */}
      <div className="prep-section grid grid-cols-[26mm_minmax(0,1fr)] gap-x-3">
        <SectionLabel>① BAN PLAN</SectionLabel>
        <div className="flex min-w-0 flex-col gap-0.5 text-xs">
          <p data-testid="prep-ban-plan">{prepBanPlanText(data)}</p>
          {baitWatch !== null && (
            <p data-testid="prep-bait-watch">{`Bait Watch: ${baitWatch}`}</p>
          )}
        </div>
      </div>

      {/* ② OUR PICKS */}
      <div className="prep-section grid grid-cols-[26mm_minmax(0,1fr)] gap-x-3">
        <SectionLabel>② OUR PICKS</SectionLabel>
        <div className="flex min-w-0 flex-col gap-0.5 text-xs">
          <p data-testid="prep-play-now">{`PLAY NOW: ${prepPlayNowText(data)}`}</p>
          <p data-testid="prep-hold">{`HOLD: ${prepHoldText(data)}`}</p>
          <p data-testid="prep-conditional">{`CONDITIONAL: ${prepConditionalText(data)}`}</p>
        </div>
      </div>

      {/* ③ PROTECT */}
      <div className="prep-section grid grid-cols-[26mm_minmax(0,1fr)] gap-x-3">
        <SectionLabel>③ PROTECT</SectionLabel>
        <div className="min-w-0 text-xs">
          <p data-testid="prep-protect">{prepProtectText(data)}</p>
        </div>
      </div>

      {/* ④ FUNCTION MATRIX */}
      <div className="prep-section grid grid-cols-[26mm_minmax(0,1fr)] gap-x-3">
        <SectionLabel>④ FUNCTION MATRIX</SectionLabel>
        <div className="min-w-0">
          <table className="w-full text-left text-xs">
            <thead>
              <tr>
                <th className="text-[11px] font-semibold text-muted">Function</th>
                <th className="text-[11px] font-semibold text-muted">{data.header.blueTag}</th>
                <th className="text-[11px] font-semibold text-muted">{data.header.redTag}</th>
                <th className="text-[11px] font-semibold text-muted">
                  {`${data.header.redTag} after #1 ban`}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.matrix.map((row) => (
                <tr key={row.tag} data-testid={`prep-matrix-row-${row.tag}`}>
                  <td className="text-xs text-muted">{row.label}</td>
                  <MatrixCell value={row.blue} band={row.blueBand} />
                  <MatrixCell value={row.red} band={row.redBand} />
                  <MatrixCell value={row.redAfterBan} band={row.redAfterBanBand} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ⑤ SCORE-STATE FLIPS */}
      <div className="prep-section grid grid-cols-[26mm_minmax(0,1fr)] gap-x-3">
        <SectionLabel>⑤ SCORE-STATE FLIPS</SectionLabel>
        <div className="flex min-w-0 flex-col gap-0.5 text-xs">
          {data.flips.map((f) => (
            <p key={f.scoreState} data-testid={`prep-flip-${f.scoreState}`}>{prepFlipText(f)}</p>
          ))}
        </div>
      </div>

      {/* ⑥ COACH OVERRIDES */}
      <div className="prep-section grid grid-cols-[26mm_minmax(0,1fr)] gap-x-3">
        <SectionLabel>⑥ COACH OVERRIDES</SectionLabel>
        <div className="min-w-0 text-xs">
          <p data-testid="prep-overrides">{prepOverridesText(data)}</p>
        </div>
      </div>

      {/* ⑦ NOTES */}
      <div className="prep-section grid grid-cols-[26mm_minmax(0,1fr)] gap-x-3">
        <SectionLabel>⑦ NOTES</SectionLabel>
        <div className="min-w-0">
          <div data-testid="prep-notes" className="prep-notes-line h-6 border-b border-line" />
        </div>
      </div>

      <p className="prep-disclaimer text-[9px] leading-tight text-muted">{PREP_DISCLAIMER}</p>

      {dialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Copy Markdown"
          className="prep-dialog fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="flex w-full max-w-2xl flex-col gap-2 rounded border border-line bg-panel p-3">
            <p className="text-xs text-muted">
              Clipboard unavailable — select all and copy manually.
            </p>
            <textarea
              ref={textareaRef}
              readOnly
              value={md}
              rows={16}
              className="w-full rounded border border-line bg-bg p-2 font-mono text-[11px] text-text"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => { setDialogOpen(false); }}
                className="rounded border border-line px-2 py-1 text-xs font-semibold hover:bg-text/10"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
