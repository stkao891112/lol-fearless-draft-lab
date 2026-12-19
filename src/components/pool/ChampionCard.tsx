// T2 實作（MiniMax）｜docs/02 §5.2 英雄卡。
// 燈號一律「顏色＋文字＋圖示」三重編碼（§5.1）：SignalBadge 與本檔的 ⚑BAIT／#rank 皆含文字。
import type { Side } from "../../data/schema";
import type { EvaluatedChampion } from "../../engine/types";
import { SampleTag, SignalBadge, TierBadge, TokenAvatar } from "../ui/Badges";

interface ChampionCardProps {
  side: Side;
  champion: EvaluatedChampion;
  /** champions[].name；找不到時由呼叫端退回 championId */
  displayName: string;
  /** 指派選手池中該英雄的樣本場數；找不到時為 0 */
  games: number;
}

export function ChampionCard({ side, champion, displayName, games }: ChampionCardProps) {
  const isBait = champion.activeOverride.tags.includes("BAN_BAIT");
  // BLUE：HOLD 顯示 DraftDebt，其餘顯示 NetPickScore
  const score = champion.decision === "HOLD_FOR_LATER"
    ? champion.draftDebt
    : champion.netPickScore;

  return (
    <button
      type="button"
      onClick={() => {
        // Block 05：開 Evidence Card
      }}
      className="flex min-w-0 max-w-full items-center gap-1.5 rounded border border-line bg-bg px-1.5 py-1 text-left hover:border-muted"
    >
      <TokenAvatar name={displayName} tier={champion.effectiveTier} size={24} />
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
  );
}
