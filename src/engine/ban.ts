// T3 實作｜docs/02 §3.6 對手 OppDebtBan 與 Ban 推薦清單
// 介面由 T0 定案，不可改函式名稱與參數。
import type { TeamContext } from "./context";
import { getMeta, getOverride } from "./context";
import { OPP_DEBT_FUTURE_MULTIPLIER, OPP_DEBT_WEIGHTS } from "./constants";
import { funcDebt, poolDebt } from "./debt";
import type { BaitWatchEntry, BanEntry } from "./types";

export interface OppDebtResult { pOpp: number; sBottle: number; sFunc: number; oppDebtBan: number }

/**
 * OppDebtBan = min(100, (0.35 P_opp + 0.35 S_bottle + 0.30 S_func) · (1 + 0.10 W_future))
 * ctx 為對手（RED）context；pOpp 由呼叫端以 championPriority(ctx, c).P 傳入；
 * S_bottle = poolDebt(ctx, c, false)；S_func = funcDebt(ctx, c)。
 */
export function oppDebtBan(ctx: TeamContext, championId: string, pOpp: number, wFuture: number): OppDebtResult {
  const sBottle = poolDebt(ctx, championId, false);
  const sFunc = funcDebt(ctx, championId);
  const base = OPP_DEBT_WEIGHTS.pOpp * pOpp + OPP_DEBT_WEIGHTS.sBottle * sBottle + OPP_DEBT_WEIGHTS.sFunc * sFunc;
  const oppDebtBan = Math.min(100, base * (1 + OPP_DEBT_FUTURE_MULTIPLIER * wFuture));
  return { pOpp, sBottle, sFunc, oppDebtBan };
}

type Scored = { championId: string; name: string; score: OppDebtResult };

/** OppDebtBan 降冪 → S_func 降冪 → 英雄顯示名稱字母序（§3.6），名稱相同再比 championId */
const EPS = 1e-9; // 浮點誤差視為同分
const desc = (a: number, b: number): number => (Math.abs(a - b) > EPS ? b - a : 0);
const compareScored = (a: Scored, b: Scored): number =>
  desc(a.score.oppDebtBan, b.score.oppDebtBan)
  || desc(a.score.sFunc, b.score.sFunc)
  || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  || (a.championId < b.championId ? -1 : a.championId > b.championId ? 1 : 0);

/** MUST_BAN 釘選置頂，其餘依 compareScored；回傳排序後的清單 */
function orderCandidates(ctx: TeamContext, candidates: Scored[]): { item: Scored; pinned: boolean }[] {
  const pinned = candidates.filter(x => getOverride(ctx, x.championId).status === "MUST_BAN").sort(compareScored);
  const rest = candidates.filter(x => getOverride(ctx, x.championId).status !== "MUST_BAN").sort(compareScored);
  return [...pinned.map(item => ({ item, pinned: true })), ...rest.map(item => ({ item, pinned: false }))];
}

/**
 * §3.6 Ban 清單規則：
 * 候選 = scores 的 key（已是對手 Avail，currentBans 已排除）− BAN_BAIT − IGNORE（從 ctx.overrides 讀）。
 * MUST_BAN 釘選置頂（pinned=true，多個時依 OppDebtBan 排）；其餘依 OppDebtBan 降冪 → S_func 降冪 → 英雄名稱字母序。
 * rank 從 1 起算連號。baitWatch 的 wouldBeRank = 把 BAN_BAIT 英雄放回候選後算出的名次。
 */
export function banRanking(
  ctx: TeamContext, scores: ReadonlyMap<string, OppDebtResult>,
): { banList: BanEntry[]; baitWatch: BaitWatchEntry[] } {
  const all: Scored[] = [...scores].map(([championId, score]) => ({ championId, name: getMeta(ctx, championId).name, score }));
  const isIgnored = (id: string) => getOverride(ctx, id).status === "IGNORE";
  // §4.1 MUST_BAN 與 BAN_BAIT 互斥；若狀態殘留兩者（例如只改 status 沒清 tags），以 MUST_BAN 為準（R1 審查）
  const isBait = (id: string) => {
    const ov = getOverride(ctx, id);
    return ov.tags.includes("BAN_BAIT") && ov.status !== "MUST_BAN";
  };

  const notIgnored = all.filter(x => !isIgnored(x.championId));
  const candidates = notIgnored.filter(x => !isBait(x.championId));
  const banList: BanEntry[] = orderCandidates(ctx, candidates).map(({ item, pinned }, i) => ({
    championId: item.championId, rank: i + 1, pinned,
  }));

  // Bait Watch：每隻 BAN_BAIT 英雄單獨放回候選，算它原本會是第幾名
  const baitWatch: BaitWatchEntry[] = notIgnored
    .filter(x => isBait(x.championId))
    .map(bait => {
      const ordered = orderCandidates(ctx, [...candidates, bait]);
      return { championId: bait.championId, wouldBeRank: ordered.findIndex(o => o.item === bait) + 1 };
    })
    .sort((a, b) => a.wouldBeRank - b.wouldBeRank || (a.championId < b.championId ? -1 : 1));
  return { banList, baitWatch };
}
