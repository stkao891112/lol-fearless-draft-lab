// T2 實作（MiniMax）｜docs/02 §5.2 選手列、§5.6「0 COMFORT LEFT」紅框。
import type { ReactNode } from "react";
import type { Role, Side } from "../../data/schema";
import { SIDE_META } from "../ui/constants";

interface PlayerRowProps {
  side: Side;
  role: Role;
  handle: string;
  rEffText: string;
  /** Protect（BLUE）／ Bottleneck（RED）選手：該列加 ◆ 強調 */
  spotlight: boolean;
  /** §5.6：已無 SIGNATURE／COMFORT → 紅框＋徽章 */
  zeroComfortLeft: boolean;
  children: ReactNode;
}

export function PlayerRow({
  side, role, handle, rEffText, spotlight, zeroComfortLeft, children,
}: PlayerRowProps) {
  return (
    <div
      className={`min-w-0 rounded border px-2 py-1.5 ${
        zeroComfortLeft ? "border-bankrupt bg-bankrupt/5" : "border-line bg-panel"
      }`}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="shrink-0 text-[10px] font-bold tracking-wider text-muted">{role}</span>
        <span className={`min-w-0 truncate text-xs font-semibold ${SIDE_META[side].text}`}>
          {spotlight && <span aria-hidden>{"◆ "}</span>}
          {handle}
        </span>
        <span className="shrink-0 text-[11px] tabular-nums text-text">R {rEffText}</span>
        {zeroComfortLeft && (
          <span className="shrink-0 rounded border border-bankrupt bg-bankrupt/15 px-1 text-[10px] font-bold leading-4 text-bankrupt">
            0 COMFORT LEFT
          </span>
        )}
      </div>
      <div className="mt-1.5 flex min-w-0 flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
