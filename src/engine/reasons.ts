// 決定論理由引擎（docs/02 §4.2）＋ War Room 卡片選取（docs/02 §5.3）
// 純函數：同樣的 (dataset, series, overrides) 永遠得到同樣字串。
//
// ── T0 介面合約（主管定案，實作者不得更改簽章與下列已實作的格式化工具）──
// 變數定義：
//   {score}       series.scoreState 原字串（例 "2:1"）
//   {champion}    champions[].name（顯示名）
//   {player}      我方指派選手 handle；{oppPlayer} 對手指派選手 handle
//   {oppTeam}     dataset.opponent.tag（例 "APX"）
//   {rEffAfter}   指派選手在 withoutChampion(ctx, championId) 後的 rEff
//   {rEff}        Protect 選手目前 rEff（blue.rEff[playerId]）
//   {worstTag}    該英雄 primaryTags+secondaryTags 中，移除後我方覆蓋值最低者（同值依 FUNCTION_TAGS 順序）
//   {worstBand}   該功能移除後的燈號，用 bandLabel()
//   {tagA}/{tagB} blastRadius 依 FUNCTION_TAGS 順序的前兩個（Blast=1 時只有 tagA）
//   {counterHint} activeOverride.counterHint，空值 fallback "keep your counter-pick ready"
//   翻轉 Unlock    decision=PLAY_NOW 且 effectiveTier=SIGNATURE 且同資料同覆寫在 "0:0" 為 HOLD_FOR_LATER
//   Protect       模板句尾改為 "away from {player}"（對齊 §5.3 線框，主管裁定）；flexChampion 以 ctx.entries（Avail）判斷
//   Ban Blast≥2 但 zeroComfortLeft=false → "Ban {champion}: {oppTeam} goes bankrupt on {tagA} & {tagB}."（主管補定）
//   後綴順序      headline + Low Sample（0<n<3，n=指派選手該英雄場數）+ Flex Contention
//   {roleA}/{roleB} 同陣營持有此英雄的位置，依 ROLE_ORDER 取前兩個
//   RED 英雄：有 BAN_BAIT 標籤且非 MUST_BAN → Bait 模板；否則依 blastRadius 長度選 Ban 模板（IGNORE 也照算）
// 數字一律 fmt2()；netPickScore 的 "+" 只在模板字面有 "+" 時出現（負數會變成 "+-4.58" → 用 signed2()）。
import type { ChampionOverride, FunctionTag, OverrideMap, SeriesDataset } from "../data/schema";
import { FUNCTION_TAGS, MATCHING_TIERS, OPP_DEBT_FUTURE_MULTIPLIER, PRIORITY_WEIGHTS, ROLE_ORDER } from "./constants";
import {
  assignedEntry, buildTeamContext, entriesForChampion, entriesForPlayer, getMeta,
  resolveOverrides, withoutChampion, type PoolEntry, type TeamContext,
} from "./context";
import { coverage, coverageBand, rEff } from "./coverage";
import { evaluateSeries } from "./evaluateSeries";
import { championPriority } from "./priority";
import { isLowSample } from "./shrinkage";
import type {
  CoverageBand, EvaluatedChampion, EvaluatedSeries, EvidenceCard, ProtectReason, WarRoomCards,
} from "./types";

/** 2 位小數、半進位；先加 1e-9 吸收浮點誤差（34.125 在乘法後可能是 34.12499999） */
export function fmt2(x: number): string {
  const r = Math.round((x + Math.sign(x) * 1e-9) * 100) / 100;
  return (Object.is(r, -0) ? 0 : r).toFixed(2);
}

/** 模板寫 "+{x}" 時使用：正數與 0 → "+23.11"，負數 → "-4.58" */
export function signed2(x: number): string {
  const s = fmt2(x);
  return s.startsWith("-") ? s : `+${s}`;
}

export const TAG_LABEL: Record<FunctionTag, string> = {
  ENGAGE: "Engage", FRONTLINE: "Frontline", AP_DAMAGE: "AP Damage", AD_DAMAGE: "AD Damage",
  SCALING: "Scaling", PEEL: "Peel", PICK: "Pick", LANE_PRESSURE: "Lane Pressure",
};

export function bandLabel(b: CoverageBand): string {
  return b === "CRITICAL_1_BAN_RISK" ? "CRITICAL" : b;
}

export const COUNTER_HINT_FALLBACK = "keep your counter-pick ready";

// ── 內部工具 ───────────────────────────────────────────────
const EPS = 1e-9;

/** 依 FUNCTION_TAGS 順序排出此英雄的 primary + secondary tags */
function championTags(ctx: TeamContext, championId: string): FunctionTag[] {
  const meta = getMeta(ctx, championId);
  return FUNCTION_TAGS.filter(t => meta.primaryTags.includes(t) || meta.secondaryTags.includes(t));
}

function requireAssigned(ctx: TeamContext, championId: string): PoolEntry {
  const e = assignedEntry(ctx, championId);
  if (e === undefined) throw new Error(`英雄 ${championId} 不在 ${ctx.side} 的可用池中`);
  return e;
}

function championName(ctx: TeamContext, championId: string): string {
  return getMeta(ctx, championId).name;
}

/** 啟用中的覆寫：status（非 null 時）＋ tags */
function overrideStrings(ov: ChampionOverride): string[] {
  const out: string[] = [];
  if (ov.status !== null) out.push(ov.status);
  for (const t of ov.tags) out.push(t);
  return out;
}

/** 後綴：Low Sample（指派選手該英雄 0 < n < 3）＋ Flex Contention */
function suffixes(ctx: TeamContext, champ: EvaluatedChampion): string {
  const assigned = requireAssigned(ctx, champ.championId);
  let out = "";
  if (isLowSample(assigned.games)) out += ` (Low Sample, n=${assigned.games})`;
  if (champ.flexContention) {
    const roles = [...new Set(entriesForChampion(ctx, champ.championId).map(e => e.role))]
      .sort((a, b) => ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b));
    const roleA = roles[0];
    const roleB = roles[1];
    if (roleA !== undefined && roleB !== undefined) {
      out += ` ⚠ Flex Contention: ${championName(ctx, champ.championId)} anchors ${roleA} and ${roleB}.`;
    }
  }
  return out;
}

/** 我方 headline（docs/02 §4.2 前四列） */
function ourHeadline(
  ctx: TeamContext, champ: EvaluatedChampion, series: EvaluatedSeries, isFlip: boolean,
): string {
  const name = championName(ctx, champ.championId);
  const assigned = requireAssigned(ctx, champ.championId);
  const after = coverage(withoutChampion(ctx, champ.championId));
  const rEffAfter = rEff(withoutChampion(ctx, champ.championId), assigned.playerId);
  const debt = champ.draftDebt ?? 0;
  const net = champ.netPickScore ?? 0;
  const score = series.scoreState;

  if (champ.decision === "HOLD_FOR_LATER") {
    const tags = championTags(ctx, champ.championId);
    let worst: FunctionTag | undefined;
    for (const tag of tags) {
      if (worst === undefined || after[tag] < after[worst] - EPS) worst = tag;
    }
    if (worst === undefined) throw new Error(`英雄 ${champ.championId} 沒有功能標籤`);
    return `Hold ${name}: picking it now costs ${fmt2(debt)} Draft Debt — ${assigned.handle}`
      + ` drops to ${fmt2(rEffAfter)} comfort and ${TAG_LABEL[worst]} goes`
      + ` ${bandLabel(coverageBand(after[worst]))} for Game 5.`;
  }
  if (champ.decision === "PLAY_NOW") {
    if (isFlip) {
      return `Unlock ${name}: at ${score}, Game 5 debt is only ${fmt2(debt)}.`
        + ` Play your ace now (${signed2(net)} net).`;
    }
    return `Play ${name} now: ${signed2(net)} net at ${score}, and ${assigned.handle}`
      + ` keeps ${fmt2(rEffAfter)} comfort for Game 5.`;
  }
  return `${name} is conditional: ${fmt2(net)} net at ${score}.`
    + ` Pick it only into a favorable matchup.`;
}

/** 對手 headline（docs/02 §4.2 Ban／Bait 列） */
function oppHeadline(ctx: TeamContext, champ: EvaluatedChampion): string {
  const name = championName(ctx, champ.championId);
  const assigned = requireAssigned(ctx, champ.championId);
  const ov = champ.activeOverride;
  if (ov.tags.includes("BAN_BAIT") && ov.status !== "MUST_BAN") { // 與 ban.ts 一致：兩者殘留時以 MUST_BAN 為準
    const hint = ov.counterHint !== undefined && ov.counterHint !== ""
      ? ov.counterHint : COUNTER_HINT_FALLBACK;
    return `${name} is flagged as Ban Bait — let them pick it. Counter ready: ${hint}.`;
  }
  const tagA = champ.blastRadius[0];
  const tagB = champ.blastRadius[1];
  if (tagA !== undefined && tagB !== undefined) {
    if (champ.zeroComfortLeft) {
      return `Ban ${name}: ${assigned.handle} has 0 Comfort left and ${ctx.team.tag}`
        + ` goes bankrupt on ${TAG_LABEL[tagA]} & ${TAG_LABEL[tagB]}.`;
    }
    return `Ban ${name}: ${ctx.team.tag} goes bankrupt on ${TAG_LABEL[tagA]} & ${TAG_LABEL[tagB]}.`;
  }
  if (tagA !== undefined) {
    return `Ban ${name}: ${ctx.team.tag} loses its last reliable ${TAG_LABEL[tagA]}.`;
  }
  const rEffAfter = rEff(withoutChampion(ctx, champ.championId), assigned.playerId);
  return `Ban ${name}: inflicts ${fmt2(champ.oppDebtBan ?? 0)} Opponent Debt;`
    + ` ${assigned.handle} drops to ${fmt2(rEffAfter)} comfort.`;
}

/** 我方 ruleFired（§3.5 決策規則） */
function ourRuleFired(champ: EvaluatedChampion): string {
  if (champ.decision === "HOLD_FOR_LATER") return "Rule 1: Debt ≥ 65 and W_future ≥ 0.80 → HOLD";
  if (champ.decision === "PLAY_NOW") return "Rule 2: Net ≥ 20 and Debt < 55 → PLAY NOW";
  return "Rule 3: otherwise → CONDITIONAL";
}

/** 對手 ruleFired（§3.6 Ban 清單規則） */
function oppRuleFired(champ: EvaluatedChampion): string {
  const ov = champ.activeOverride;
  if (ov.status === "MUST_BAN") return "Pinned: Must Ban";
  if (ov.tags.includes("BAN_BAIT")) return "Excluded: Ban Bait";
  if (ov.status === "IGNORE") return "Excluded: Ignored";
  return "Ranked by OppDebtBan";
}

function buildEvidence(
  ctx: TeamContext, champ: EvaluatedChampion, series: EvaluatedSeries,
): EvidenceCard {
  const pr = champ.priority;
  const assigned = requireAssigned(ctx, champ.championId);
  const afterCtx = withoutChampion(ctx, champ.championId);
  const beforeCov = coverage(ctx);
  const afterCov = coverage(afterCtx);

  const formula: EvidenceCard["formula"] = [
    { label: "M", value: pr.M, weight: PRIORITY_WEIGHTS.M },
    { label: "Prof", value: pr.Prof, weight: PRIORITY_WEIGHTS.Prof },
    { label: "L", value: pr.L, weight: PRIORITY_WEIGHTS.L },
    { label: "Fit", value: pr.Fit, weight: PRIORITY_WEIGHTS.Fit },
  ];
  if (champ.side === "BLUE") {
    formula.push(
      { label: "P", value: pr.P },
      { label: "D_pool", value: champ.dPool ?? 0 },
      { label: "D_func", value: champ.dFunc ?? 0 },
      { label: "D_reveal", value: champ.dReveal ?? 0 },
      { label: "DraftDebt", value: champ.draftDebt ?? 0 },
      { label: "NetPick", value: champ.netPickScore ?? 0 },
    );
  } else {
    formula.push(
      { label: "P_opp", value: pr.P },
      { label: "S_bottle", value: champ.sBottle ?? 0 },
      { label: "S_func", value: champ.sFunc ?? 0 },
      { label: "Multiplier", value: 1 + OPP_DEBT_FUTURE_MULTIPLIER * series.wFuture },
    );
  }

  const pool: EvidenceCard["pool"] = {
    playerHandle: assigned.handle,
    rEffBefore: rEff(ctx, assigned.playerId),
    rEffAfter: rEff(afterCtx, assigned.playerId),
    remaining: entriesForPlayer(afterCtx, assigned.playerId).map(e => ({
      championId: e.championId, tier: e.tier, wins: e.wins, games: e.games,
      lowSample: isLowSample(e.games),
    })),
    zeroComfortLeft: champ.zeroComfortLeft,
  };

  const cov: EvidenceCard["coverage"] = championTags(ctx, champ.championId).map(tag => ({
    tag,
    before: beforeCov[tag], after: afterCov[tag],
    bandBefore: coverageBand(beforeCov[tag]), bandAfter: coverageBand(afterCov[tag]),
  }));

  const context: EvidenceCard["context"] = {
    scoreState: series.scoreState,
    wNow: series.wNow,
    wFuture: series.wFuture,
    overrides: overrideStrings(champ.activeOverride),
    ruleFired: champ.side === "BLUE" ? ourRuleFired(champ) : oppRuleFired(champ),
  };

  return { formula, pool, coverage: cov, context };
}

/** Protect 理由（§4.2 Protect 模板 + §5.3 卡 3） */
function buildProtect(blueCtx: TeamContext, series: EvaluatedSeries): ProtectReason {
  // §5.6：已無 SIGNATURE／COMFORT 的選手（0 Comfort Left）優先；多位時取 rEff 最低、再依位置順序。否則用 Bottleneck Player
  const zeroComfort = blueCtx.team.players
    .filter(p => !entriesForPlayer(blueCtx, p.id).some(e => MATCHING_TIERS.includes(e.tier)))
    .sort((a, b) => {
      const d = (series.blue.rEff[a.id] ?? 0) - (series.blue.rEff[b.id] ?? 0);
      return Math.abs(d) > EPS ? d : ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role);
    });
  const playerId = zeroComfort[0]?.id ?? series.blue.bottleneckPlayerId;
  const player = blueCtx.team.players.find(p => p.id === playerId);
  if (player === undefined) throw new Error(`找不到瓶頸選手 ${playerId}`);
  const rEffValue = series.blue.rEff[playerId] ?? 0;

  // 瓶頸選手池中、隊上他人也持有的英雄 → 取 P 最高者為 flexChampion
  const holders = entriesForPlayer(blueCtx, playerId);
  const pickBest = (ids: string[]): string | null => {
    let bestId: string | null = null;
    let bestP = -Infinity;
    for (const id of ids) {
      const p = championPriority(blueCtx, id).P;
      if (bestId === null || p > bestP + EPS) { bestId = id; bestP = p; }
    }
    return bestId;
  };
  const mine = [...new Set(holders.map(e => e.championId))];
  const cross = mine.filter(id =>
    new Set(entriesForChampion(blueCtx, id).map(e => e.playerId)).size > 1);
  const flexId = pickBest(cross);

  const base = `Protect ${player.handle}: thinnest pool on our side (${fmt2(rEffValue)} comfort left).`;
  const bestId = pickBest(mine);
  if (flexId !== null) {
    return {
      playerId, flexChampionId: flexId,
      headline: `${base} Don't flex ${championName(blueCtx, flexId)} away from ${player.handle}.`,
    };
  }
  if (bestId !== null) {
    return {
      playerId, flexChampionId: null,
      headline: `${base} Don't spend ${championName(blueCtx, bestId)} before Game 5.`,
    };
  }
  // 池全空（全部 IGNORE 等退化狀態）：沒有可指名的英雄
  return { playerId, flexChampionId: null, headline: base };
}

/**
 * 回傳新的 EvaluatedSeries：ourChampions／oppChampions 每一隻都填 reasons（headline + evidence），
 * 並填 series.protect。不修改輸入物件。
 */
export function attachReasons(
  dataset: SeriesDataset, series: EvaluatedSeries, overrides?: Partial<OverrideMap>,
): EvaluatedSeries {
  const resolved = resolveOverrides(dataset, overrides);
  const blueCtx = buildTeamContext(dataset, "BLUE", resolved);
  const redCtx = buildTeamContext(dataset, "RED", resolved);

  // 翻轉判定：同資料同覆寫在 "0:0" 為 HOLD_FOR_LATER（延遲計算，只在需要時跑一次）
  let baseline: Map<string, EvaluatedChampion> | null = null;
  const isFlip = (champ: EvaluatedChampion): boolean => {
    if (champ.decision !== "PLAY_NOW" || champ.effectiveTier !== "SIGNATURE") return false;
    if (baseline === null) {
      baseline = new Map(
        evaluateSeries(dataset, "0:0", overrides).ourChampions.map(c => [c.championId, c]),
      );
    }
    return baseline.get(champ.championId)?.decision === "HOLD_FOR_LATER";
  };

  const ourChampions = series.ourChampions.map(champ => {
    const unlock = isFlip(champ);
    return {
      ...champ,
      reasons: {
        headline: ourHeadline(blueCtx, champ, series, unlock) + suffixes(blueCtx, champ),
        evidence: buildEvidence(blueCtx, champ, series),
        unlock,
      },
    };
  });

  const oppChampions = series.oppChampions.map(champ => ({
    ...champ,
    reasons: {
      headline: oppHeadline(redCtx, champ) + suffixes(redCtx, champ),
      evidence: buildEvidence(redCtx, champ, series),
    },
  }));

  return {
    ...series,
    ourChampions,
    oppChampions,
    protect: buildProtect(blueCtx, series),
  };
}

/**
 * docs/02 §5.3 三張卡選取。輸入必須是 attachReasons 之後的 series（headline 直接取用）。
 * ban：banList 第 1 名（MUST_BAN 已釘選置頂）；banList 空 → null
 * pick：有 HOLD → DraftDebt 最高者 kind=HOLD，playInstead = NetPick 最高的 PLAY_NOW（沒有則 null）；
 *       無 HOLD → NetPick 最高的 PLAY_NOW，headline 為翻轉 Unlock（reasons.unlock）才標 UNLOCK，否則 PLAY
 *       （2026-12-19 使用者裁定 A：kind 與 headline 一致，不再只看 SIGNATURE）；
 *       無 PLAY_NOW → NetPick 最高的 CONDITIONAL，kind=BEST_CONDITIONAL；ourChampions 空 → null
 * protect：series.protect
 */
export function selectWarRoom(series: EvaluatedSeries): WarRoomCards {
  const headlineOf = (c: EvaluatedChampion): string => {
    if (c.reasons === undefined) throw new Error(`英雄 ${c.championId} 尚未 attachReasons`);
    return c.reasons.headline;
  };

  // ── 卡 1：Ban 清單第 1 名 ──
  const top = series.banList[0];
  let ban: WarRoomCards["ban"] = null;
  if (top !== undefined) {
    const champ = series.oppChampions.find(c => c.championId === top.championId);
    if (champ === undefined) throw new Error(`Ban 清單第 1 名 ${top.championId} 不在 oppChampions`);
    ban = {
      championId: champ.championId,
      oppDebtBan: champ.oppDebtBan ?? 0,
      pinned: top.pinned,
      blastRadius: champ.blastRadius,
      zeroComfortPlayerId: champ.zeroComfortLeft ? champ.assignedPlayerId : null,
      headline: headlineOf(champ),
    };
  }

  // ── 卡 2：HOLD / UNLOCK / PLAY / BEST_CONDITIONAL ──
  const best = (list: EvaluatedChampion[], key: (c: EvaluatedChampion) => number):
    EvaluatedChampion | null => {
    let out: EvaluatedChampion | null = null;
    let bestVal = -Infinity;
    for (const c of list) {
      const v = key(c);
      if (out === null || v > bestVal + EPS) { out = c; bestVal = v; }
    }
    return out;
  };
  const byDebt = (c: EvaluatedChampion): number => c.draftDebt ?? 0;
  const byNet = (c: EvaluatedChampion): number => c.netPickScore ?? 0;

  const holds = series.ourChampions.filter(c => c.decision === "HOLD_FOR_LATER");
  const playNows = series.ourChampions.filter(c => c.decision === "PLAY_NOW");
  const conditionals = series.ourChampions.filter(c => c.decision === "CONDITIONAL");

  let pick: WarRoomCards["pick"] = null;
  if (series.ourChampions.length > 0) {
    const hold = best(holds, byDebt);
    if (hold !== null) {
      const alt = best(playNows, byNet);
      pick = {
        kind: "HOLD",
        championId: hold.championId,
        draftDebt: hold.draftDebt ?? 0,
        netPickScore: hold.netPickScore ?? 0,
        playInstead: alt === null
          ? null
          : { championId: alt.championId, netPickScore: alt.netPickScore ?? 0 },
        headline: headlineOf(hold),
      };
    } else {
      const play = best(playNows, byNet);
      if (play !== null) {
        pick = {
          kind: play.reasons?.unlock === true ? "UNLOCK" : "PLAY",
          championId: play.championId,
          draftDebt: play.draftDebt ?? 0,
          netPickScore: play.netPickScore ?? 0,
          playInstead: null,
          headline: headlineOf(play),
        };
      } else {
        const cond = best(conditionals, byNet);
        if (cond !== null) {
          pick = {
            kind: "BEST_CONDITIONAL",
            championId: cond.championId,
            draftDebt: cond.draftDebt ?? 0,
            netPickScore: cond.netPickScore ?? 0,
            playInstead: null,
            headline: headlineOf(cond),
          };
        }
      }
    }
  }

  // ── 卡 3：Protect ──
  const protect = series.protect;
  if (protect === undefined) throw new Error("series.protect 尚未 attachReasons");
  return {
    ban,
    pick,
    protect: {
      playerId: protect.playerId,
      rEff: series.blue.rEff[protect.playerId] ?? 0,
      flexChampionId: protect.flexChampionId,
      headline: protect.headline,
    },
  };
}
