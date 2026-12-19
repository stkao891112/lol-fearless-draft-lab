// docs/02 §5.2 主戰情室骨架（Block 04 T0）。三欄：左藍、中 Tactical Core（Block 05）、右紅。
import { LockoutStrip } from "./header/LockoutStrip";
import { SeriesScoreboard } from "./header/SeriesScoreboard";
import { PoolColumn } from "./pool/PoolColumn";

export function MainBoard() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 space-y-2 border-b border-line bg-panel px-4 py-3">
        <SeriesScoreboard />
        <LockoutStrip />
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] divide-x divide-line">
        <section className="min-h-0 min-w-0 overflow-y-auto" aria-label="Our team">
          <PoolColumn side="BLUE" />
        </section>
        <section className="min-h-0 min-w-0 overflow-y-auto p-4" aria-label="Tactical core">
          <h2 className="text-xs font-semibold tracking-widest text-muted">TACTICAL CORE</h2>
          <p className="mt-2 text-sm text-muted">Ban recommendations & function matrix — Block 05.</p>
        </section>
        <section className="min-h-0 min-w-0 overflow-y-auto" aria-label="Opponent">
          <PoolColumn side="RED" />
        </section>
      </div>
    </div>
  );
}
