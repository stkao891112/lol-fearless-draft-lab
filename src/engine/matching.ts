// T2 實作｜docs/02 §3.4 跨位防呆 ②：二分圖最大匹配（Kuhn's DFS 即可）
// 介面由 T0 定案，不可改函式名稱與參數；實作時刪除 throw。
import type { Role } from "../data/schema";
import { MATCHING_TIERS, ROLE_ORDER } from "./constants";
import { availableChampionIds, withoutChampion } from "./context";
import type { TeamContext } from "./context";
import type { MatchingResult } from "./types";

/** 左側 5 個位置（ctx.team.players），右側 Distinct(Avail)；tier ∈ MATCHING_TIERS 才連邊 */
export function maxMatching(ctx: TeamContext): MatchingResult {
  // 依位置順序嘗試，多個最大匹配時 ROLE GAP 結果與資料陣列順序無關（R1 審查）
  const players = [...ctx.team.players].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
  const champions = availableChampionIds(ctx);
  const championIndex = new Map<string, number>(champions.map((id, i) => [id, i]));

  // adj[i] = 左側第 i 位選手可連的英雄索引
  const adj: number[][] = players.map(player =>
    ctx.entries
      .filter(e => e.playerId === player.id && MATCHING_TIERS.includes(e.tier))
      .map(e => championIndex.get(e.championId))
      .filter((idx): idx is number => idx !== undefined),
  );

  // matchRight[j] = 連到英雄 j 的左側索引；-1 表示未匹配
  const matchRight: number[] = champions.map(() => -1);

  const tryKuhn = (left: number, visited: boolean[]): boolean => {
    const edges = adj[left] ?? [];
    for (const right of edges) {
      if (visited[right] === true) continue;
      visited[right] = true;
      const owner = matchRight[right] ?? -1;
      if (owner === -1 || tryKuhn(owner, visited)) {
        matchRight[right] = left;
        return true;
      }
    }
    return false;
  };

  const matchedLeft = new Set<number>();
  for (let left = 0; left < players.length; left++) {
    if (tryKuhn(left, champions.map(() => false))) matchedLeft.add(left);
  }

  const unmatchedRoles: Role[] = players
    .filter((_, i) => !matchedLeft.has(i))
    .map(p => p.role)
    .sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));

  return { size: matchedLeft.size, unmatchedRoles };
}

/** 只對出現在 ≥ 2 位選手池（ctx.entries）的英雄判斷：MM(T∖c) < MM(T) */
export function hasFlexContention(ctx: TeamContext, championId: string): boolean {
  const holders = new Set(ctx.entries.filter(e => e.championId === championId).map(e => e.playerId));
  if (holders.size < 2) return false;
  return maxMatching(withoutChampion(ctx, championId)).size < maxMatching(ctx).size;
}
