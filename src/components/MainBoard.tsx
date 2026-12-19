// docs/02 §5.2 主戰情室。三欄：左藍、中 Tactical Core（Block 05）、右紅。
import { useState } from "react";
import { BanBoard } from "./core/BanBoard";
import { FunctionMatrix } from "./core/FunctionMatrix";
import { EvidenceCard } from "./evidence/EvidenceCard";
import { LockoutStrip } from "./header/LockoutStrip";
import { SeriesScoreboard } from "./header/SeriesScoreboard";
import { OverridePopover, type OverrideTarget } from "./override/OverridePopover";
import { PoolColumn } from "./pool/PoolColumn";
import { OpenOverrideContext } from "./ui/overrideContext";

export function MainBoard() {
  const [hoverBanId, setHoverBanId] = useState<string | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<OverrideTarget | null>(null);

  return (
    <OpenOverrideContext.Provider value={setOverrideTarget}>
      <div className="flex h-full min-h-0 flex-col">
        <header className="shrink-0 space-y-2 border-b border-line bg-panel px-4 py-3">
          <SeriesScoreboard />
          <LockoutStrip />
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] divide-x divide-line">
          <section className="min-h-0 min-w-0 overflow-y-auto" aria-label="Our team">
            <PoolColumn side="BLUE" />
          </section>
          <section className="min-h-0 min-w-0 space-y-4 overflow-y-auto p-4" aria-label="Tactical core">
            <BanBoard onHoverBan={setHoverBanId} />
            <div className="border-t border-line" />
            <FunctionMatrix previewBanId={hoverBanId} />
          </section>
          <section className="min-h-0 min-w-0 overflow-y-auto" aria-label="Opponent">
            <PoolColumn side="RED" />
          </section>
        </div>
      </div>
      <EvidenceCard />
      <OverridePopover target={overrideTarget} onClose={() => setOverrideTarget(null)} />
    </OpenOverrideContext.Provider>
  );
}
