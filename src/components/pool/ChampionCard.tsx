// T2 實作（MiniMax）｜docs/02 §5.2 英雄卡。
// 燈號一律「顏色＋文字＋圖示」三重編碼（§5.1）：SignalBadge 與本檔的 ⚑BAIT／#rank 皆含文字。
import type { Side } from "../../data/schema";
import type { EvaluatedChampion } from "../../engine/types";
import { useDraftStore } from "../../store/useDraftStore";
import { useOverrideTrigger } from "../override/useOverrideTrigger";
import { SampleTag, SignalBadge, TierBadge } from "../ui/Badges";
import { ChampionToken } from "../ui/ChampionToken";
import type { FunctionTag, Role } from "../../data/schema";
import { useOpenOverride } from "../ui/overrideContext";

interface ChampionCardProps {
  side: Side;
  champion: EvaluatedChampion;
  /** champions[].name；找不到時由呼叫端退回 championId */
  displayName: string;
  /** 指派選手池中該英雄的樣本場數；找不到時為 0 */
  games: number;
  /** Block 08：SVG 備援外環色（指派選手位置）與角落圖示（primaryTags[0]） */
  role?: Role | undefined;
  primaryTag?: FunctionTag | undefined;
}

export function ChampionCard({ side, champion, displayName, games, role, primaryTag }: ChampionCardProps) {
  const isBait = champion.activeOverride.tags.includes("BAN_BAIT");
  // BLUE：HOLD 顯示 DraftDebt，其餘顯示 NetPickScore
  const score = champion.decision === "HOLD_FOR_LATER"
    ? champion.draftDebt
    : champion.netPickScore;
  const selectChampion = useDraftStore(s => s.selectChampion);
  const openOverride = useOpenOverride();
  const trigger = useOverrideTrigger(side, champion.championId, openOverride);

  return (
    <span className="flex min-w-0 max-w-full items-stretch rounded border border-line bg-bg hover:border-muted">
    <button
      type="button"
      onClick={() => {
        if (trigger.consumeClick()) return; // 長按已開 Override，不再開 Evidence Card
        selectChampion({ side, championId: champion.championId });
      }}
      onContextMenu={trigger.onContextMenu}
      onPointerDown={trigger.onPointerDown}
      onPointerUp={trigger.onPointerUp}
      onPointerLeave={trigger.onPointerLeave}
      className="flex min-w-0 items-center gap-1.5 px-1.5 py-1 text-left"
    >
      <ChampionToken championId={champion.championId} name={displayName} role={role} primaryTag={primaryTag} size={24} />
      <span className="min-w-0 truncate text-xs font-medium text-text">{displayName}</span>
      <TierBadge tier={champion.effectiveTier} />
      <SampleTag games={games} />
      {side === "BLUE" && champion.decision !== undefined && score !== undefined && (
        <SignalBadge decision={champion.decision} score={score} />
      )}
      {side === "RED" && isBait && (
        <span className="shrink-0 rounded border border-hold/60 bg-hold/10 px-1 text-[10px] font-semibold leading-4 text-hold">
          ⚑BAIT
        </span>
      )}
      {side === "RED" && champion.banRank !== null && champion.banRank !== undefined && (
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-muted">
          #{champion.banRank}
        </span>
      )}
    </button>
    <button
      type="button"
      aria-label={`Override ${displayName}`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        openOverride({ side, championId: champion.championId, x: r.left, y: r.bottom });
      }}
      className="shrink-0 border-l border-line px-1 text-xs text-muted hover:text-text"
    >
      ⋯
    </button>
    </span>
  );
}
