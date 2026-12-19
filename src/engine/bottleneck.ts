// T3 實作｜docs/02 §3.4 Bottleneck Player（木桶選手）
// 介面由 T0 定案，不可改函式名稱與參數。
import type { TeamContext } from "./context";
import { entriesForPlayer } from "./context";
import { MATCHING_TIERS, ROLE_ORDER } from "./constants";
import { rEff } from "./coverage";

/** R_eff 最小 → SIGNATURE+COMFORT 數量較少 → 位置順序 TOP>JGL>MID>BOT>SUP；回傳 playerId */
export function bottleneckPlayer(ctx: TeamContext): string {
  const rows = ctx.team.players.map(p => ({
    id: p.id,
    rEff: rEff(ctx, p.id),
    reliable: entriesForPlayer(ctx, p.id).filter(e => MATCHING_TIERS.includes(e.tier)).length,
    roleIdx: ROLE_ORDER.indexOf(p.role),
  }));
  const EPS = 1e-9; // 浮點加總誤差視為同分
  rows.sort((a, b) => (Math.abs(a.rEff - b.rEff) > EPS ? a.rEff - b.rEff : 0) || a.reliable - b.reliable || a.roleIdx - b.roleIdx);
  const first = rows[0];
  if (!first) throw new Error("隊伍沒有選手");
  return first.id;
}
