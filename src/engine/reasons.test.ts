// Block 03｜docs/02 §4.2 理由引擎、§5.3 War Room 卡片選取、§3.5 決策規則
import { describe, expect, it } from "vitest";
import demo from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema, type ScoreState, type SeriesDataset } from "../data/schema";
import { evaluateSeries } from "./evaluateSeries";
import { attachReasons, COUNTER_HINT_FALLBACK, selectWarRoom, signed2 } from "./reasons";
import type { EvaluatedChampion, EvaluatedSeries } from "./types";

const dataset = SeriesDatasetSchema.parse(demo);

const at = (s: ScoreState) => attachReasons(dataset, evaluateSeries(dataset, s));
const our = (series: EvaluatedSeries, id: string): EvaluatedChampion => {
  const c = series.ourChampions.find(x => x.championId === id);
  if (c === undefined) throw new Error(`ourChampions 沒有 ${id}`);
  return c;
};
const opp = (series: EvaluatedSeries, id: string): EvaluatedChampion => {
  const c = series.oppChampions.find(x => x.championId === id);
  if (c === undefined) throw new Error(`oppChampions 沒有 ${id}`);
  return c;
};
const headline = (c: EvaluatedChampion): string => {
  if (c.reasons === undefined) throw new Error(`${c.championId} 沒有 reasons`);
  return c.reasons.headline;
};
const evidence = (c: EvaluatedChampion) => {
  if (c.reasons === undefined) throw new Error(`${c.championId} 沒有 reasons`);
  return c.reasons.evidence;
};

/** 我方池改造：把某選手的池換成指定項目（測 fallback 分支用） */
function withOurPools(
  ds: SeriesDataset,
  edits: { playerId: string; pool: SeriesDataset["ourTeam"]["players"][number]["pool"] }[],
): SeriesDataset {
  return {
    ...ds,
    ourTeam: {
      ...ds.ourTeam,
      players: ds.ourTeam.players.map(p => {
        const edit = edits.find(e => e.playerId === p.id);
        return edit === undefined ? p : { ...p, pool: edit.pool };
      }),
    },
  };
}

const pool = (championId: string, tier: "SIGNATURE" | "COMFORT" | "BACKUP", wins: number, games: number) =>
  ({ championId, tier, wins, games, counterValue: 0.5, defaultTacticalTags: [] });

describe("§4.2 headline 模板（Demo 黃金字串）", () => {
  it("Azir @ 2:1 → HOLD 模板", () => {
    expect(headline(our(at("2:1"), "Azir"))).toBe(
      "Hold Azir: picking it now costs 71.17 Draft Debt — Soren drops to 1.45 comfort and Scaling goes BANKRUPT for Game 5.",
    );
  });

  it("Azir @ 1:2 → UNLOCK（翻轉）模板", () => {
    expect(headline(our(at("1:2"), "Azir"))).toBe(
      "Unlock Azir: at 1:2, Game 5 debt is only 16.95. Play your ace now (+88.82 net).",
    );
  });

  it("Hwei @ 2:1 → PLAY 模板", () => {
    expect(headline(our(at("2:1"), "Hwei"))).toBe(
      "Play Hwei now: +23.11 net at 2:1, and Soren keeps 1.70 comfort for Game 5.",
    );
  });

  it("Leona @ 2:1 → Ban（Blast ≥ 2 且 0 Comfort）模板", () => {
    expect(headline(opp(at("2:1"), "Leona"))).toBe(
      "Ban Leona: Marrow has 0 Comfort left and APX goes bankrupt on Engage & Frontline.",
    );
  });

  it("LeeSin @ 2:1 → Bait Watch 模板", () => {
    expect(headline(opp(at("2:1"), "LeeSin"))).toBe(
      "Lee Sin is flagged as Ban Bait — let them pick it. Counter ready: Poppy.",
    );
  });

  it("series.protect @ 2:1 → Protect 模板（away from {player}）", () => {
    const s = at("2:1");
    expect(s.protect?.playerId).toBe("smb-top");
    expect(s.protect?.flexChampionId).toBe("Aurora");
    expect(s.protect?.headline).toBe(
      "Protect Bastion: thinnest pool on our side (1.85 comfort left). Don't flex Aurora away from Bastion.",
    );
  });
});

describe("§4.2 其餘模板分支", () => {
  it("CONDITIONAL 模板（模板字面無 +，用 fmt2）", () => {
    expect(headline(our(at("2:1"), "MonkeyKing"))).toBe(
      "Wukong is conditional: 16.54 net at 2:1. Pick it only into a favorable matchup.",
    );
  });

  it("CONDITIONAL 負數 net 不出現 '+-'", () => {
    expect(headline(our(at("2:1"), "Viktor"))).toBe(
      "Viktor is conditional: -0.90 net at 2:1. Pick it only into a favorable matchup.",
    );
    expect(signed2(-4.581389411027558)).toBe("-4.58");
  });

  it("signed2：正數帶 +、負數不重複正負號", () => {
    expect(signed2(23.111126049630254)).toBe("+23.11");
    expect(signed2(-4.581389411027558)).toBe("-4.58");
    expect(signed2(0)).toBe("+0.00");
  });

  it("Ban（Blast = 1）模板：Gwen @ 2:1", () => {
    const c = opp(at("2:1"), "Gwen");
    expect(c.blastRadius).toEqual(["FRONTLINE"]);
    expect(headline(c)).toBe("Ban Gwen: APX loses its last reliable Frontline.");
  });

  it("Ban（一般）模板：Zeri @ 2:1", () => {
    const c = opp(at("2:1"), "Zeri");
    expect(c.blastRadius).toEqual([]);
    expect(headline(c)).toBe("Ban Zeri: inflicts 63.37 Opponent Debt; Rook drops to 1.10 comfort.");
  });

  it("Ban（Blast ≥ 2 但無 0 Comfort）fallback：把 Lulu 升為 COMFORT", () => {
    const ov = { RED: { Lulu: { status: "COMFORT" as const, tags: [] } } };
    const s = attachReasons(dataset, evaluateSeries(dataset, "2:1", ov), ov);
    const c = opp(s, "Leona");
    expect(c.blastRadius).toEqual(["ENGAGE", "FRONTLINE"]);
    expect(c.zeroComfortLeft).toBe(false);
    expect(headline(c)).toBe("Ban Leona: APX goes bankrupt on Engage & Frontline.");
  });

  it("Bait counterHint fallback：移除 counterHint", () => {
    const ov = { RED: { LeeSin: { status: null, tags: ["BAN_BAIT" as const] } } };
    const s = attachReasons(dataset, evaluateSeries(dataset, "2:1", ov), ov);
    expect(headline(opp(s, "LeeSin"))).toBe(
      `Lee Sin is flagged as Ban Bait — let them pick it. Counter ready: ${COUNTER_HINT_FALLBACK}.`,
    );
    expect(COUNTER_HINT_FALLBACK).toBe("keep your counter-pick ready");
  });

  it("Protect 無跨位英雄 → Don't spend {bestChampion} before Game 5.", () => {
    // 移除所有跨位英雄持有者：Bastion 只剩 Ornn／Aurora（單人）、Poppy 剩 Bastion
    const ds = withOurPools(dataset, [
      { playerId: "smb-jgl", pool: [pool("MonkeyKing", "SIGNATURE", 9, 12), pool("JarvanIV", "COMFORT", 5, 8)] },
      { playerId: "smb-mid", pool: [pool("Azir", "SIGNATURE", 11, 14), pool("Hwei", "COMFORT", 6, 8), pool("Viktor", "BACKUP", 2, 3)] },
      { playerId: "smb-sup", pool: [pool("Thresh", "SIGNATURE", 8, 11), pool("Nami", "COMFORT", 5, 8)] },
    ]);
    const s = attachReasons(ds, evaluateSeries(ds, "2:1"));
    expect(s.protect?.playerId).toBe("smb-jgl");
    expect(s.protect?.flexChampionId).toBeNull();
    expect(s.protect?.headline).toBe(
      "Protect Kestrel: thinnest pool on our side (1.75 comfort left). Don't spend Wukong before Game 5.",
    );
  });

  it("Low Sample 後綴（0 < n < 3）：對手 Camille n=2", () => {
    const c = opp(at("2:1"), "Camille");
    expect(headline(c)).toBe(
      "Ban Camille: inflicts 30.66 Opponent Debt; Ironside drops to 1.75 comfort. (Low Sample, n=2)",
    );
  });

  it("Low Sample 後綴：我方 Draven n=1", () => {
    expect(headline(our(at("2:1"), "Draven"))).toBe(
      "Draven is conditional: 5.05 net at 2:1. Pick it only into a favorable matchup. (Low Sample, n=1)",
    );
  });

  it("Flex Contention 後綴：Poppy 同時是 TOP 與 JGL 的唯一可靠牌", () => {
    const ds = withOurPools(dataset, [
      { playerId: "smb-jgl", pool: [pool("Poppy", "COMFORT", 4, 5)] },
      { playerId: "smb-sup", pool: [pool("Poppy", "COMFORT", 2, 4)] },
    ]);
    const s = attachReasons(ds, evaluateSeries(ds, "2:1"));
    const c = our(s, "Poppy");
    expect(c.flexContention).toBe(true);
    expect(headline(c)).toBe(
      "Hold Poppy: picking it now costs 99.62 Draft Debt — Kestrel drops to 0.00 comfort and Engage goes BANKRUPT for Game 5."
      + " ⚠ Flex Contention: Poppy anchors TOP and JGL.",
    );
  });

  it("後綴順序：Low Sample 在 Flex Contention 之前", () => {
    const ds = withOurPools(dataset, [
      { playerId: "smb-jgl", pool: [pool("Poppy", "COMFORT", 1, 2)] },
      { playerId: "smb-sup", pool: [pool("Poppy", "COMFORT", 1, 2)] },
    ]);
    const s = attachReasons(ds, evaluateSeries(ds, "2:1"));
    expect(headline(our(s, "Poppy"))).toBe(
      "Hold Poppy: picking it now costs 99.62 Draft Debt — Kestrel drops to 0.00 comfort and Engage goes BANKRUPT for Game 5."
      + " (Low Sample, n=2) ⚠ Flex Contention: Poppy anchors TOP and JGL.",
    );
  });
});

describe("§4.2 EvidenceCard 四區塊", () => {
  it("Azir @ 2:1：① formula 十項，標籤與權重完整", () => {
    const ev = evidence(our(at("2:1"), "Azir"));
    expect(ev.formula.map(f => f.label)).toEqual([
      "M", "Prof", "L", "Fit", "P", "D_pool", "D_func", "D_reveal", "DraftDebt", "NetPick",
    ]);
    expect(ev.formula.slice(0, 4).map(f => f.weight)).toEqual([0.4, 0.3, 0.2, 0.1]);
    expect(ev.formula.slice(4).every(f => f.weight === undefined)).toBe(true);
    expect(ev.formula[4]?.value).toBeCloseTo(78.3422729618163, 6);
    expect(ev.formula[5]?.value).toBeCloseTo(40.816326530612244, 6);
    expect(ev.formula[6]?.value).toBeCloseTo(94.75, 6);
    expect(ev.formula[7]?.value).toBe(0);
    expect(ev.formula[8]?.value).toBeCloseTo(71.17232142857142, 6);
    expect(ev.formula[9]?.value).toBeCloseTo(-4.581389411027558, 6);
  });

  it("Azir @ 2:1：② pool（rEffBefore 2.45 → rEffAfter 1.45、remaining 清單）", () => {
    const ev = evidence(our(at("2:1"), "Azir"));
    expect(ev.pool.playerHandle).toBe("Soren");
    expect(ev.pool.rEffBefore).toBeCloseTo(2.45, 6);
    expect(ev.pool.rEffAfter).toBeCloseTo(1.45, 6);
    expect(ev.pool.zeroComfortLeft).toBe(false);
    expect(ev.pool.remaining.map(r => r.championId)).toEqual(["Hwei", "Viktor", "Aurora"]);
    expect(ev.pool.remaining).toEqual([
      { championId: "Hwei", tier: "COMFORT", wins: 6, games: 8, lowSample: false },
      { championId: "Viktor", tier: "BACKUP", wins: 2, games: 3, lowSample: false },
      { championId: "Aurora", tier: "BACKUP", wins: 1, games: 2, lowSample: true },
    ]);
  });

  it("Azir @ 2:1：③ coverage 三個 tag 的 before／after／band", () => {
    const ev = evidence(our(at("2:1"), "Azir"));
    expect(ev.coverage.map(c => c.tag)).toEqual(["AP_DAMAGE", "SCALING", "LANE_PRESSURE"]);
    expect(ev.coverage[0]).toEqual({
      tag: "AP_DAMAGE", before: 2.85, after: 1.85,
      bandBefore: "THIN", bandAfter: "CRITICAL_1_BAN_RISK",
    });
    expect(ev.coverage[1]?.before).toBeCloseTo(1.725, 6);
    expect(ev.coverage[1]?.after).toBeCloseTo(0.725, 6);
    expect(ev.coverage[1]?.bandBefore).toBe("CRITICAL_1_BAN_RISK");
    expect(ev.coverage[1]?.bandAfter).toBe("BANKRUPT");
    expect(ev.coverage[2]).toEqual({
      tag: "LANE_PRESSURE", before: 2.725, after: 2.225,
      bandBefore: "THIN", bandAfter: "THIN",
    });
  });

  it("Azir @ 2:1：④ context（ruleFired = Rule 1、overrides 空）", () => {
    const ev = evidence(our(at("2:1"), "Azir"));
    expect(ev.context).toEqual({
      scoreState: "2:1",
      wNow: 0.85,
      wFuture: 1.05,
      overrides: [],
      ruleFired: "Rule 1: Debt ≥ 65 and W_future ≥ 0.80 → HOLD",
    });
  });

  it("ruleFired：我方 PLAY_NOW / CONDITIONAL", () => {
    expect(evidence(our(at("2:1"), "Hwei")).context.ruleFired).toBe("Rule 2: Net ≥ 20 and Debt < 55 → PLAY NOW");
    expect(evidence(our(at("2:1"), "MonkeyKing")).context.ruleFired).toBe("Rule 3: otherwise → CONDITIONAL");
  });

  it("Leona @ 2:1：④ ruleFired = Ranked by OppDebtBan", () => {
    const ev = evidence(opp(at("2:1"), "Leona"));
    expect(ev.context).toEqual({
      scoreState: "2:1",
      wNow: 0.85,
      wFuture: 1.05,
      overrides: [],
      ruleFired: "Ranked by OppDebtBan",
    });
  });

  it("LeeSin @ 2:1：④ overrides = [BAN_BAIT]、ruleFired = Excluded: Ban Bait", () => {
    const ev = evidence(opp(at("2:1"), "LeeSin"));
    expect(ev.context.overrides).toEqual(["BAN_BAIT"]);
    expect(ev.context.ruleFired).toBe("Excluded: Ban Bait");
  });

  it("對手 overrides：status 先於 tags（MUST_BAN → Pinned: Must Ban）", () => {
    const ov = { RED: { Zeri: { status: "MUST_BAN" as const, tags: [] } } };
    const s = attachReasons(dataset, evaluateSeries(dataset, "2:1", ov), ov);
    const ctx = evidence(opp(s, "Zeri")).context;
    expect(ctx.overrides).toEqual(["MUST_BAN"]);
    expect(ctx.ruleFired).toBe("Pinned: Must Ban");
  });

  it("對手 IGNORE → Excluded: Ignored；status + tags 兩者都列出", () => {
    const ov = { RED: { Jayce: { status: "IGNORE" as const, tags: ["BAN_BAIT" as const] } } };
    const s = attachReasons(dataset, evaluateSeries(dataset, "2:1", ov), ov);
    const c = opp(s, "Jayce");
    expect(c.banRank).toBeNull();
    expect(evidence(c).context.overrides).toEqual(["IGNORE", "BAN_BAIT"]);
    expect(evidence(c).context.ruleFired).toBe("Excluded: Ban Bait");
  });

  it("對手 ① formula 八項：P_opp／S_bottle／S_func／Multiplier", () => {
    const ev = evidence(opp(at("2:1"), "Leona"));
    expect(ev.formula.map(f => f.label)).toEqual([
      "M", "Prof", "L", "Fit", "P_opp", "S_bottle", "S_func", "Multiplier",
    ]);
    expect(ev.formula.slice(0, 4).map(f => f.weight)).toEqual([0.4, 0.3, 0.2, 0.1]);
    expect(ev.formula[7]?.value).toBeCloseTo(1 + 0.10 * 1.05, 6);
    expect(ev.formula[4]?.value).toBeCloseTo(72.67, 2);
  });
});

describe("§5.3 selectWarRoom", () => {
  it("2:1：ban Leona / pick HOLD Azir（playInstead Hwei）/ protect smb-top", () => {
    const cards = selectWarRoom(at("2:1"));
    expect(cards.ban?.championId).toBe("Leona");
    expect(cards.ban?.zeroComfortPlayerId).toBe("apx-sup");
    expect(cards.ban?.pinned).toBe(false);
    expect(cards.ban?.blastRadius).toEqual(["ENGAGE", "FRONTLINE"]);
    expect(cards.ban?.oppDebtBan).toBeCloseTo(81.25949337277254, 6);
    expect(cards.ban?.headline).toBe(
      "Ban Leona: Marrow has 0 Comfort left and APX goes bankrupt on Engage & Frontline.",
    );

    expect(cards.pick?.kind).toBe("HOLD");
    expect(cards.pick?.championId).toBe("Azir");
    expect(cards.pick?.draftDebt).toBeCloseTo(71.17232142857142, 6);
    expect(cards.pick?.netPickScore).toBeCloseTo(-4.581389411027558, 6);
    expect(cards.pick?.playInstead?.championId).toBe("Hwei");
    expect(cards.pick?.playInstead?.netPickScore).toBeCloseTo(23.111126049630254, 6);
    expect(cards.pick?.headline).toBe(
      "Hold Azir: picking it now costs 71.17 Draft Debt — Soren drops to 1.45 comfort and Scaling goes BANKRUPT for Game 5.",
    );

    expect(cards.protect.playerId).toBe("smb-top");
    expect(cards.protect.rEff).toBeCloseTo(1.85, 6);
    expect(cards.protect.flexChampionId).toBe("Aurora");
    expect(cards.protect.headline).toBe(
      "Protect Bastion: thinnest pool on our side (1.85 comfort left). Don't flex Aurora away from Bastion.",
    );
  });

  it("1:2：pick = UNLOCK Azir（無 playInstead）", () => {
    const cards = selectWarRoom(at("1:2"));
    expect(cards.pick?.kind).toBe("UNLOCK");
    expect(cards.pick?.championId).toBe("Azir");
    expect(cards.pick?.playInstead).toBeNull();
    expect(cards.pick?.draftDebt).toBeCloseTo(16.94579081632653, 6);
    expect(cards.pick?.netPickScore).toBeCloseTo(88.8162776821255, 6);
    expect(cards.pick?.headline).toBe(
      "Unlock Azir: at 1:2, Game 5 debt is only 16.95. Play your ace now (+88.82 net).",
    );
  });

  it("無 HOLD → NetPick 最高的 PLAY_NOW；非 SIGNATURE 為 PLAY", () => {
    const cards = selectWarRoom(at("0:1"));
    expect(cards.pick?.kind).toBe("PLAY");
    expect(cards.pick?.championId).toBe("Hwei");
    expect(cards.pick?.playInstead).toBeNull();
  });

  it("無 HOLD 且無 PLAY_NOW → BEST_CONDITIONAL fallback", () => {
    const ds = withOurPools(dataset, dataset.ourTeam.players.map(p => ({
      playerId: p.id,
      pool: p.pool.map(i => ({ ...i, tier: "BACKUP" as const, wins: 0, games: 1, counterValue: 0, defaultTacticalTags: [] })),
    })));
    const s = attachReasons(ds, evaluateSeries(ds, "0:0"));
    expect(s.ourChampions.every(c => c.decision === "CONDITIONAL")).toBe(true);
    const cards = selectWarRoom(s);
    expect(cards.pick?.kind).toBe("BEST_CONDITIONAL");
    expect(cards.pick?.championId).toBe("Hwei");
    expect(cards.pick?.playInstead).toBeNull();
    expect(cards.pick?.headline).toBe(
      "Hwei is conditional: 2.79 net at 0:0. Pick it only into a favorable matchup. (Low Sample, n=1)",
    );
  });

  it("HOLD 但無 PLAY_NOW → playInstead = null", () => {
    const ds = withOurPools(dataset, dataset.ourTeam.players.map(p => ({
      playerId: p.id,
      pool: p.pool.map(i => ({ ...i, tier: "BACKUP" as const, wins: 0, games: 1, counterValue: 0, defaultTacticalTags: [] })),
    })));
    const cards = selectWarRoom(attachReasons(ds, evaluateSeries(ds, "2:1")));
    expect(cards.pick?.kind).toBe("HOLD");
    expect(cards.pick?.championId).toBe("Poppy");
    expect(cards.pick?.playInstead).toBeNull();
  });

  it("我方全被 IGNORE → pick = null", () => {
    const blue: Record<string, { status: "IGNORE"; tags: [] }> = {};
    for (const c of dataset.champions) blue[c.id] = { status: "IGNORE", tags: [] };
    const ov = { BLUE: blue };
    const cards = selectWarRoom(attachReasons(dataset, evaluateSeries(dataset, "2:1", ov), ov));
    expect(cards.pick).toBeNull();
  });

  it("banList 空（對手全被 IGNORE）→ ban = null", () => {
    const red: Record<string, { status: "IGNORE"; tags: [] }> = {};
    for (const c of dataset.champions) red[c.id] = { status: "IGNORE", tags: [] };
    const ov = { RED: red };
    const s = attachReasons(dataset, evaluateSeries(dataset, "2:1", ov), ov);
    expect(s.banList).toEqual([]);
    expect(selectWarRoom(s).ban).toBeNull();
  });

  it("MUST_BAN 釘選置頂 → ban.pinned = true", () => {
    const ov = { RED: { Zeri: { status: "MUST_BAN" as const, tags: [] } } };
    const cards = selectWarRoom(attachReasons(dataset, evaluateSeries(dataset, "2:1", ov), ov));
    expect(cards.ban?.championId).toBe("Zeri");
    expect(cards.ban?.pinned).toBe(true);
    expect(cards.ban?.zeroComfortPlayerId).toBeNull();
  });

  it("未 attachReasons 的 series 會丟錯", () => {
    expect(() => selectWarRoom(evaluateSeries(dataset, "2:1"))).toThrow();
  });
});

describe("純函數與不變性", () => {
  it("attachReasons 不修改輸入 series", () => {
    const input = evaluateSeries(dataset, "2:1");
    const before = JSON.stringify(input);
    const out = attachReasons(dataset, input);
    expect(JSON.stringify(input)).toBe(before);
    expect(out).not.toBe(input);
    expect(out.ourChampions[0]).not.toBe(input.ourChampions[0]);
  });

  it("每一隻 ourChampions／oppChampions 都有 reasons", () => {
    for (const s of ["0:0", "2:1", "1:2", "2:2"] as ScoreState[]) {
      const r = at(s);
      expect(r.ourChampions.length).toBeGreaterThan(0);
      expect(r.oppChampions.length).toBeGreaterThan(0);
      for (const c of [...r.ourChampions, ...r.oppChampions]) {
        expect(c.reasons).toBeDefined();
        expect(c.reasons?.headline.length).toBeGreaterThan(0);
        expect(c.reasons?.evidence.formula.length).toBeGreaterThan(0);
      }
      expect(r.protect).toBeDefined();
    }
  });

  it("同樣輸入 → 同樣輸出（決定論）", () => {
    const a = JSON.stringify(at("2:1"));
    const b = JSON.stringify(at("2:1"));
    expect(a).toBe(b);
  });

  it("任何比分、任何英雄的 headline 都不含 '+-' 或 'NaN'／'undefined'", () => {
    for (const s of ["0:0", "1:0", "0:1", "2:0", "1:1", "0:2", "2:1", "1:2", "2:2"] as ScoreState[]) {
      const r = at(s);
      for (const c of [...r.ourChampions, ...r.oppChampions]) {
        const h = headline(c);
        expect(h.includes("+-")).toBe(false);
        expect(h.includes("NaN")).toBe(false);
        expect(h.includes("undefined")).toBe(false);
      }
      expect(r.protect?.headline.includes("NaN")).toBe(false);
    }
  });
});

// 2026-12-19 使用者裁定 A：卡 2 kind=UNLOCK 只在 headline 為翻轉 Unlock 時，否則 PLAY
describe("selectWarRoom 卡 2 UNLOCK 與 headline 一致（裁定 A）", () => {
  const ign = { BLUE: { Azir: { status: "IGNORE" as const, tags: [] } }, RED: {} };
  const atO = (s: ScoreState) => attachReasons(dataset, evaluateSeries(dataset, s, ign), ign);

  it("Azir IGNORE @ 0:2：Wukong 是 SIGNATURE 但未翻轉 → PLAY（不是 UNLOCK）", () => {
    const series = atO("0:2");
    const cards = selectWarRoom(series);
    expect(cards.pick?.championId).toBe("MonkeyKing");
    const champ = series.ourChampions.find(c => c.championId === "MonkeyKing");
    expect(champ?.effectiveTier).toBe("SIGNATURE");
    expect(champ?.reasons?.unlock).toBe(false);
    expect(cards.pick?.kind).toBe("PLAY");
    expect(cards.pick?.headline.startsWith("Play Wukong now:")).toBe(true);
  });

  it("9 種比分 × 預設／Azir IGNORE：kind=UNLOCK ⇔ headline 以 Unlock 開頭", () => {
    const scores: ScoreState[] = ["0:0","1:0","0:1","2:0","1:1","0:2","2:1","1:2","2:2"];
    for (const s of scores) for (const series of [at(s), atO(s)]) {
      const pick = selectWarRoom(series).pick;
      expect(pick).not.toBeNull();
      expect(pick?.kind === "UNLOCK").toBe(pick?.headline.startsWith("Unlock ") ?? false);
    }
  });
});
