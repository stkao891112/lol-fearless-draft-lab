// Block 04 T0 共用元件合約：header／pool 實作者只能 import，不得修改本檔。
// 燈號一律「顏色＋文字＋圖示」三重編碼（docs/02 §5.1）。
import type { ProficiencyTier, Side } from "../../data/schema";
import type { Decision } from "../../engine/types";
import { DECISION_META, SIDE_META, TIER_META } from "./constants";

/** 分層徽章：S / C / B，帶分層色 */
export function TierBadge({ tier }: { tier: ProficiencyTier }) {
  const m = TIER_META[tier];
  return (
    <span className={`inline-flex h-4 min-w-4 items-center justify-center rounded border px-0.5 text-[10px] font-bold leading-none ${m.ring} ${m.text}`}
      title={tier}>{m.short}</span>
  );
}

/** 決策燈號：▶PLAY / ⏸HOLD / ◇COND ＋（可選）分數 */
export function SignalBadge({ decision, score }: { decision: Decision; score?: number }) {
  const m = DECISION_META[decision];
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1 text-[10px] font-semibold tabular-nums leading-4 ${m.cls}`}>
      <span aria-hidden>{m.icon}</span>{m.label}{score !== undefined && <span>{score.toFixed(2)}</span>}
    </span>
  );
}

/** 小樣本灰標：0<n<3 → Low Sample (n=2)；n=0 → No Games；n≥3 不顯示 */
export function SampleTag({ games }: { games: number }) {
  if (games >= 3) return null;
  return (
    <span className="rounded bg-cond/30 px-1 text-[9px] font-medium leading-4 text-muted">
      {games === 0 ? "No Games" : `Low Sample (n=${games})`}
    </span>
  );
}

/** 暫用頭像：英雄名前 2 字母縮寫＋分層色外框（P1 再換 Data Dragon 圖） */
export function TokenAvatar({ name, tier, size = 28 }: { name: string; tier?: ProficiencyTier; size?: number }) {
  const ring = tier ? TIER_META[tier].ring : "border-line";
  const abbr = name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded border-2 bg-bg font-bold text-text ${ring}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>{abbr}</span>
  );
}

/** 鎖死英雄小方塊：依陣營藍框／紅框 */
export function LockedChip({ name, side }: { name: string; side: Side }) {
  const abbr = name.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase();
  return (
    <span className={`inline-flex h-6 w-6 items-center justify-center rounded border-2 bg-panel text-[9px] font-bold text-muted ${SIDE_META[side].border}`}
      title={name}>{abbr}</span>
  );
}
