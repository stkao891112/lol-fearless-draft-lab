// Block 05 T2 實作（stub 由 T0 主管建立，props 簽名不可改）｜docs/02 §5.2 FUNCTION MATRIX
// 基準：useEvaluatedSeries().blue／red 的 coverage、bands；預覽：engine/preview.ts previewRedAfterBan
import { useMemo } from "react";
import { useDraftStore } from "../../store/useDraftStore";
import { useEvaluatedSeries } from "../../store/selectors";
import { FUNCTION_TAGS } from "../../engine/constants";
import { fmt2, TAG_LABEL } from "../../engine/reasons";
import { previewRedAfterBan } from "../../engine/preview";
import type { FunctionTag } from "../../data/schema";
import type { CoverageBand } from "../../engine/types";
import { BAND_META, SIDE_META } from "../ui/constants";

/** 小長條底色（Tailwind 需字面 class，不可從 BAND_META.cls 推導） */
const BAR_CLS: Record<CoverageBand, string> = {
  BANKRUPT: "bg-bankrupt",
  CRITICAL_1_BAN_RISK: "bg-critical",
  THIN: "bg-thin",
  HEALTHY: "bg-healthy",
};

interface FunctionMatrixProps {
  /** 非 null 時，APX 欄改顯示「Ban 掉此英雄後」的數值與燈號 */
  previewBanId: string | null;
}

/** 小長條寬度：value/4，上限 1（docs/02 §5.2 線框的 ■■■ 比例） */
function barRatio(value: number): number {
  return Math.max(0, Math.min(value / 4, 1));
}

function Band({ band }: { band: CoverageBand }) {
  const m = BAND_META[band];
  return (
    <span
      data-band={band}
      className={`inline-flex min-w-0 items-center gap-0.5 text-[10px] font-semibold leading-4 ${m.cls}`}
    >
      <span aria-hidden>{m.icon}</span>
      {m.label}
    </span>
  );
}

interface CellProps {
  side: "BLUE" | "RED";
  tag: FunctionTag;
  value: number;
  band: CoverageBand;
  /** 預覽時的 Ban 前數值；null = 非預覽 */
  before: number | null;
  bandChanged: boolean;
}

function Cell({ side, tag, value, band, before, bandChanged }: CellProps) {
  const beforeText = before === null ? null : fmt2(before);
  const afterText = fmt2(value);
  const same = beforeText !== null && beforeText === afterText;
  return (
    <div
      data-testid={`cell-${side}-${tag}`}
      className={`flex min-w-0 flex-col gap-0.5 rounded px-1 ${
        bandChanged ? "bg-text/10 ring-1 ring-text" : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-1">
        <span className="shrink-0 whitespace-nowrap text-[11px] tabular-nums text-text">
          {beforeText === null || same ? afterText : `${beforeText} → ${afterText}`}
        </span>
        <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded bg-line" aria-hidden>
          <span
            className={`block h-full rounded ${BAR_CLS[band]}`}
            style={{ width: `${barRatio(value) * 100}%` }}
          />
        </span>
      </div>
      <Band band={band} />
    </div>
  );
}

export function FunctionMatrix({ previewBanId }: FunctionMatrixProps) {
  const series = useEvaluatedSeries();
  const dataset = useDraftStore((s) => s.dataset);
  const overrides = useDraftStore((s) => s.overrides);

  const preview = useMemo(
    () =>
      previewBanId === null
        ? null
        : previewRedAfterBan(dataset, overrides, previewBanId),
    [dataset, overrides, previewBanId],
  );

  const previewName =
    previewBanId === null
      ? null
      : (dataset.champions.find((c) => c.id === previewBanId)?.name ?? previewBanId);

  return (
    <div data-testid="function-matrix" className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span className="text-sm font-bold tracking-widest text-text">FUNCTION MATRIX</span>
        {previewName !== null && (
          <span className="text-xs font-semibold text-red-side">{`Preview: Ban ${previewName}`}</span>
        )}
      </div>

      {/* 表頭 */}
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-1 border-b border-line pb-1">
        <span className="min-w-0 truncate text-xs font-semibold text-muted">Function</span>
        <div className="grid min-w-0 grid-cols-2 gap-1">
          <span className={`min-w-0 truncate text-xs font-bold ${SIDE_META.BLUE.text}`}>
            {dataset.ourTeam.tag}
          </span>
          <span className={`min-w-0 truncate text-xs font-bold ${SIDE_META.RED.text}`}>
            {dataset.opponent.tag}
          </span>
        </div>
      </div>

      {/* 8 列 */}
      {FUNCTION_TAGS.map((tag) => {
        const redCov = preview === null ? series.red.coverage[tag] : preview.coverage[tag];
        const redBand = preview === null ? series.red.bands[tag] : preview.bands[tag];
        const bandChanged = preview !== null && preview.bands[tag] !== series.red.bands[tag];
        return (
          <div
            key={tag}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] items-center gap-1"
          >
            <span className="min-w-0 truncate text-xs text-muted">{TAG_LABEL[tag]}</span>
            <div className="grid min-w-0 grid-cols-2 gap-1">
              <Cell
                side="BLUE"
                tag={tag}
                value={series.blue.coverage[tag]}
                band={series.blue.bands[tag]}
                before={null}
                bandChanged={false}
              />
              <Cell
                side="RED"
                tag={tag}
                value={redCov}
                band={redBand}
                before={preview === null ? null : series.red.coverage[tag]}
                bandChanged={bandChanged}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
