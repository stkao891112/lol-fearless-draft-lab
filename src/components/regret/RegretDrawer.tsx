// Block 08 T3 實作：Counterfactual Regret 抽屜（docs/02 §3.7）。
// 計算全部交給 src/engine/regret.ts（只 import，不修改）。
// 資料來源：useDraftStore 的 dataset／scoreState／overrides。
import { useEffect, useMemo, useState, type JSX } from "react";
import type { SeriesDataset } from "../../data/schema";
import { FUNCTION_TAGS } from "../../engine/constants";
import { TAG_LABEL } from "../../engine/reasons";
import { computeRegret, regretCandidates, type RegretKind } from "../../engine/regret";
import { useDraftStore } from "../../store/useDraftStore";
import { BAND_META } from "../ui/constants";

export interface RegretDrawerProps {
  open: boolean;
  onClose: () => void;
  initialKind?: "PICK" | "BAN";
}

const KINDS: readonly RegretKind[] = ["PICK", "BAN"];

/** 各模式的預設 A/B 英雄 id（不在候選內時改用候選第 1、第 2 個） */
const PREFERRED: Record<RegretKind, readonly [string, string]> = {
  PICK: ["Azir", "Hwei"],
  BAN: ["LeeSin", "Leona"],
};

const SECTION_TITLE = "text-[11px] font-semibold uppercase tracking-wide text-muted";
const CELL = "min-w-[96px] px-2 py-1 text-left align-top whitespace-normal break-words text-xs text-text tabular-nums";
const HEAD_CELL = "min-w-[96px] px-2 py-1 text-left align-top whitespace-normal break-words text-[11px] font-semibold uppercase tracking-wide text-muted";
const ROW_HEAD = "min-w-[110px] px-2 py-1 text-left align-top whitespace-normal break-words text-xs text-muted";

function defaultsFor(kind: RegretKind, candidates: readonly string[]): readonly [string, string] {
  const [pa, pb] = PREFERRED[kind];
  const a = candidates.includes(pa) ? pa : (candidates[0] ?? "");
  const b = candidates.includes(pb) ? pb : (candidates[1] ?? "");
  return [a, b];
}

function scoreLabel(kind: RegretKind): string {
  return kind === "PICK" ? "DraftDebt" : "OppDebtBan";
}

/** 覆蓋值顯示：去尾零但保留 3 位精度（0.725、2.225、1.125 不被截斷） */
function fmtCoverage(x: number): string {
  return Number(x.toFixed(3)).toString();
}

function nameOfFactory(dataset: SeriesDataset): (id: string) => string {
  const map = new Map(dataset.champions.map(c => [c.id, c.name]));
  return (id: string): string => map.get(id) ?? id;
}

function betterLine(result: { better: "A" | "B" | "EVEN" }, nameA: string, nameB: string): string {
  if (result.better === "A") return `Plan A (${nameA}) costs less.`;
  if (result.better === "B") return `Plan B (${nameB}) costs less.`;
  return "Even.";
}

function PlanColumn({ title, championName, score, kind }: {
  title: string; championName: string; score: number; kind: RegretKind;
}) {
  return (
    <div className="min-w-0 flex-1 rounded border border-line p-2">
      <p className="min-w-0 break-words text-[11px] font-semibold uppercase tracking-wide text-muted">
        {`${title} · ${championName}`}
      </p>
      <p className="mt-1 text-xs text-muted">{scoreLabel(kind)}</p>
      <p className="text-sm font-semibold text-text tabular-nums">{score.toFixed(2)}</p>
    </div>
  );
}

export function RegretDrawer({ open, onClose, initialKind }: RegretDrawerProps): JSX.Element | null {
  const dataset = useDraftStore(s => s.dataset);
  const scoreState = useDraftStore(s => s.scoreState);
  const overrides = useDraftStore(s => s.overrides);

  const [kind, setKind] = useState<RegretKind>(initialKind ?? "PICK");
  const [pickedA, setPickedA] = useState<string | null>(null);
  const [pickedB, setPickedB] = useState<string | null>(null);

  const candidates = useMemo(
    () => regretCandidates(dataset, scoreState, kind, overrides),
    [dataset, scoreState, kind, overrides],
  );
  const [defaultA, defaultB] = useMemo(() => defaultsFor(kind, candidates), [kind, candidates]);

  // 使用者選的 id 若已不在候選內（例如切模式、換資料集），回到該模式預設值
  const aId = pickedA !== null && candidates.includes(pickedA) ? pickedA : defaultA;
  const bId = pickedB !== null && candidates.includes(pickedB) ? pickedB : defaultB;

  const nameOf = useMemo(() => nameOfFactory(dataset), [dataset]);

  const result = useMemo(
    () => computeRegret(dataset, scoreState, kind, aId, bId, overrides),
    [dataset, scoreState, kind, aId, bId, overrides],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const onKindClick = (next: RegretKind) => {
    setKind(next);
    setPickedA(null); // A/B 重設為該模式預設值
    setPickedB(null);
  };

  const nameA = nameOf(aId);
  const nameB = nameOf(bId);

  return (
    <aside
      role="dialog"
      aria-label="Compare A/B (Regret)"
      className="fixed inset-y-0 right-0 z-50 w-[420px] max-w-full overflow-y-auto overflow-x-hidden border-l border-line bg-panel p-3 shadow-xl"
    >
      <header className="border-b border-line pb-2">
        <div className="flex min-w-0 items-start gap-2">
          <h2 className="min-w-0 flex-1 break-words text-sm font-semibold text-text">
            Compare A/B (Regret)
          </h2>
          <button
            type="button"
            aria-label="Close compare"
            onClick={onClose}
            className="shrink-0 rounded border border-line px-1.5 py-0.5 text-xs text-muted hover:border-muted hover:text-text"
          >
            <span aria-hidden>✕</span>
          </button>
        </div>
        <div className="mt-2 flex items-center gap-1">
          {KINDS.map(k => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => onKindClick(k)}
              className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                kind === k ? "border-blue-side bg-blue-side/10 text-blue-side" : "border-line text-muted"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </header>

      <div className="mt-3 space-y-4">
        <section>
          <h3 className={SECTION_TITLE}>Plans</h3>
          <div className="mt-1 space-y-2">
            <label className="block min-w-0">
              <span className="text-xs text-muted">Plan A</span>
              <select
                aria-label="Plan A"
                className="mt-0.5 w-full rounded border border-line bg-bg px-1.5 py-1 text-xs text-text"
                value={aId}
                onChange={e => setPickedA(e.target.value)}
              >
                {candidates.map(id => (
                  <option key={id} value={id}>{nameOf(id)}</option>
                ))}
              </select>
            </label>
            <label className="block min-w-0">
              <span className="text-xs text-muted">Plan B</span>
              <select
                aria-label="Plan B"
                className="mt-0.5 w-full rounded border border-line bg-bg px-1.5 py-1 text-xs text-text"
                value={bId}
                onChange={e => setPickedB(e.target.value)}
              >
                {candidates.map(id => (
                  <option key={id} value={id}>{nameOf(id)}</option>
                ))}
              </select>
            </label>
          </div>
        </section>

        {result === null ? (
          <p className="break-words text-sm text-text">Pick two different champions.</p>
        ) : (
          <>
            <section>
              <p className="break-words text-2xl font-semibold text-text tabular-nums">
                {`Regret = ${result.regret.toFixed(2)}`}
              </p>
              <p className="mt-1 break-words text-xs text-muted">
                {betterLine(result, nameA, nameB)}
              </p>
              <div className="mt-2 flex min-w-0 gap-2">
                <PlanColumn title="Plan A" championName={nameA} score={result.a.score} kind={result.kind} />
                <PlanColumn title="Plan B" championName={nameB} score={result.b.score} kind={result.kind} />
              </div>
            </section>

            <section>
              <h3 className={SECTION_TITLE}>Side by side</h3>
              <table className="mt-1 w-full table-fixed border-collapse">
                <thead>
                  <tr className="border-b border-line">
                    <th className={ROW_HEAD} scope="col">Metric</th>
                    <th className={HEAD_CELL} scope="col">{`A · ${nameA}`}</th>
                    <th className={HEAD_CELL} scope="col">{`B · ${nameB}`}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-line/60">
                    <th className={ROW_HEAD} scope="row">Player</th>
                    <td className={CELL}>{result.a.playerHandle}</td>
                    <td className={CELL}>{result.b.playerHandle}</td>
                  </tr>
                  <tr className="border-b border-line/60">
                    <th className={ROW_HEAD} scope="row">R_eff after</th>
                    <td className={CELL}>{result.a.rEffAfter.toFixed(2)}</td>
                    <td className={CELL}>{result.b.rEffAfter.toFixed(2)}</td>
                  </tr>
                  {FUNCTION_TAGS.map(tag => {
                    const bandA = BAND_META[result.a.bandsAfter[tag]];
                    const bandB = BAND_META[result.b.bandsAfter[tag]];
                    return (
                      <tr key={tag} className="border-b border-line/60">
                        <th className={ROW_HEAD} scope="row">{TAG_LABEL[tag]}</th>
                        <td className={CELL}>
                          <span className="block">{fmtCoverage(result.a.coverageAfter[tag])}</span>
                          <span className={`block text-[10px] font-semibold ${bandA.cls}`}>
                            {bandA.label}
                          </span>
                        </td>
                        <td className={CELL}>
                          <span className="block">{fmtCoverage(result.b.coverageAfter[tag])}</span>
                          <span className={`block text-[10px] font-semibold ${bandB.cls}`}>
                            {bandB.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
