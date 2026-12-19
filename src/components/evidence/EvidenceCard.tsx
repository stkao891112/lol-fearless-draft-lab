// Block 05 T3 實作（無 props）｜docs/02 §4.2 Evidence Card 4 區塊、§5.1 色彩三重編碼。
// 開關：store.selectedChampion／selectChampion(null)；Esc（window keydown）關閉。
// selectedChampion 為 null、找不到該英雄（例如被 IGNORE 移除）、或沒有 reasons → render null。
import { useEffect, useMemo } from "react";
import type { FunctionTag, Side } from "../../data/schema";
import type { EvaluatedChampion, EvaluatedSeries } from "../../engine/types";
import { bandLabel, fmt2, TAG_LABEL } from "../../engine/reasons";
import { useDraftStore } from "../../store/useDraftStore";
import { useEvaluatedSeries } from "../../store/selectors";
import { SampleTag, TierBadge } from "../ui/Badges";
import { BAND_META, SIDE_META } from "../ui/constants";

const SECTION_TITLE = "text-[11px] font-semibold uppercase tracking-wide text-muted";
const ROW_TEXT = "text-xs text-text tabular-nums";

function findChampion(series: EvaluatedSeries, side: Side, championId: string): EvaluatedChampion | null {
  const list = side === "BLUE" ? series.ourChampions : series.oppChampions;
  return list.find(c => c.championId === championId) ?? null;
}

/** 0–100 橫條長度（夾在 0–100） */
function barWidth(value: number): string {
  const pct = Math.max(0, Math.min(100, value));
  return `${pct}%`;
}

function FormulaSection({ champion }: { champion: EvaluatedChampion }) {
  const formula = champion.reasons?.evidence.formula ?? [];
  return (
    <section>
      <h3 className={SECTION_TITLE}>Formula Breakdown</h3>
      <ul className="mt-1 space-y-1">
        {formula.map((item) => (
          <li key={item.label} className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-xs text-muted">{item.label}</span>
              <span className={ROW_TEXT}>{fmt2(item.value)}</span>
              {item.weight !== undefined && (
                <span className="shrink-0 text-[10px] tabular-nums text-muted">
                  {`×${item.weight.toFixed(2)}`}
                </span>
              )}
            </div>
            {item.weight !== undefined && (
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded bg-line" aria-hidden>
                <div className="h-full bg-blue-side" style={{ width: barWidth(item.value) }} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PoolSection({ champion, nameOf }: { champion: EvaluatedChampion; nameOf: (id: string) => string }) {
  const pool = champion.reasons?.evidence.pool;
  if (pool === undefined) return null;
  return (
    <section>
      <h3 className={SECTION_TITLE}>Pool Impact</h3>
      <p className="mt-1 text-xs text-text">
        <span className="font-medium">{pool.playerHandle}</span>
        <span className="ml-2 text-muted">R_eff</span>
        <span className="ml-1 tabular-nums">{`${fmt2(pool.rEffBefore)} → ${fmt2(pool.rEffAfter)}`}</span>
      </p>
      {pool.zeroComfortLeft && (
        <p className="mt-1 flex items-center gap-1 rounded border border-bankrupt/60 bg-bankrupt/10 px-1.5 py-0.5 text-xs font-semibold text-bankrupt">
          <span aria-hidden>⚠</span>
          <span>0 Comfort Left</span>
        </p>
      )}
      <ul className="mt-1 space-y-0.5">
        {pool.remaining.map((r) => (
          <li key={r.championId} className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-xs text-text">{nameOf(r.championId)}</span>
            <TierBadge tier={r.tier} />
            <span className="shrink-0 text-[11px] tabular-nums text-muted">{`${r.wins}/${r.games}`}</span>
            {r.lowSample && <SampleTag games={r.games} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CoverageSection({ champion }: { champion: EvaluatedChampion }) {
  const coverage = champion.reasons?.evidence.coverage ?? [];
  const blast = new Set<FunctionTag>(champion.blastRadius);
  return (
    <section>
      <h3 className={SECTION_TITLE}>Function Coverage</h3>
      <ul className="mt-1 space-y-0.5">
        {coverage.map((row) => {
          const isBlast = blast.has(row.tag);
          const band = BAND_META[row.bandAfter];
          return (
            <li
              key={row.tag}
              data-blast={isBlast ? "true" : undefined}
              className={`flex min-w-0 items-center gap-2 ${isBlast ? "text-bankrupt" : "text-text"}`}
            >
              <span className="min-w-0 flex-1 truncate text-xs">{TAG_LABEL[row.tag]}</span>
              <span className="shrink-0 text-xs tabular-nums">{`${fmt2(row.before)} → ${fmt2(row.after)}`}</span>
              <span className={`shrink-0 text-[10px] font-semibold ${band.cls}`}>
                <span aria-hidden>{band.icon}</span> {bandLabel(row.bandAfter)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ContextSection({ champion }: { champion: EvaluatedChampion }) {
  const context = champion.reasons?.evidence.context;
  if (context === undefined) return null;
  return (
    <section>
      <h3 className={SECTION_TITLE}>Score State &amp; Overrides</h3>
      <dl className="mt-1 space-y-0.5 text-xs">
        <div className="flex items-baseline gap-2">
          <dt className="text-muted">Score</dt>
          <dd className="tabular-nums text-text">{context.scoreState}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted">W_now</dt>
          <dd className="tabular-nums text-text">{fmt2(context.wNow)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted">W_future</dt>
          <dd className="tabular-nums text-text">{fmt2(context.wFuture)}</dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted">Overrides</dt>
          <dd className="min-w-0 break-words text-text">
            {context.overrides.length === 0 ? "None" : context.overrides.join(", ")}
          </dd>
        </div>
        <div className="flex items-baseline gap-2">
          <dt className="text-muted">Rule</dt>
          <dd className="min-w-0 break-words text-text">{context.ruleFired}</dd>
        </div>
      </dl>
    </section>
  );
}

export function EvidenceCard() {
  const selected = useDraftStore(s => s.selectedChampion);
  const dataset = useDraftStore(s => s.dataset);
  const selectChampion = useDraftStore(s => s.selectChampion);
  const series = useEvaluatedSeries();

  const champion = useMemo(() => {
    if (selected === null) return null;
    return findChampion(series, selected.side, selected.championId);
  }, [series, selected]);

  const nameOf = useMemo(() => {
    const map = new Map(dataset.champions.map(c => [c.id, c.name]));
    return (id: string): string => map.get(id) ?? id;
  }, [dataset]);

  // 側欄沒開時不註冊 Esc 監聽
  useEffect(() => {
    if (champion === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") selectChampion(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [champion, selectChampion]);

  if (champion === null || champion.reasons === undefined) return null;

  const displayName = nameOf(champion.championId);
  const sideMeta = SIDE_META[champion.side];

  return (
    <aside
      role="dialog"
      aria-label={`Evidence: ${displayName}`}
      className="fixed right-0 top-0 z-50 h-full w-[420px] max-w-full overflow-y-auto overflow-x-hidden border-l border-line bg-panel p-3 shadow-xl"
    >
      <header className="border-b border-line pb-2">
        <div className="flex min-w-0 items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <h2 className="min-w-0 truncate text-sm font-semibold text-text">{displayName}</h2>
              <TierBadge tier={champion.effectiveTier} />
              <span className={`shrink-0 text-[10px] font-semibold uppercase ${sideMeta.text}`}>
                {champion.side}
              </span>
            </div>
            <p className="mt-1 break-words text-xs text-muted">{champion.reasons.headline}</p>
          </div>
          <button
            type="button"
            aria-label="Close evidence"
            onClick={() => selectChampion(null)}
            className="shrink-0 rounded border border-line px-1.5 py-0.5 text-xs text-muted hover:border-muted hover:text-text"
          >
            <span aria-hidden>✕</span>
          </button>
        </div>
      </header>

      <div className="mt-3 space-y-4">
        <FormulaSection champion={champion} />
        <PoolSection champion={champion} nameOf={nameOf} />
        <CoverageSection champion={champion} />
        <ContextSection champion={champion} />
      </div>
    </aside>
  );
}
