// Block 06 T0：Prep Sheet 資料黃金值（docs/02 §5.4 範例）
import { describe, expect, it } from "vitest";
import { createDraftStore } from "../store/useDraftStore";
import { computePrepSheet } from "../store/selectors";

const AT = "2027-01-01T14:05:00.000Z";

describe("buildPrepSheetData（Demo 2:1）", () => {
  const d = computePrepSheet(createDraftStore().getState(), AT);

  it("header", () => {
    expect(d.header).toEqual({ blueTag: "SMB", redTag: "APX", gameNumber: 4, scoreState: "2:1",
      generatedAt: AT, dataSource: "DEMO_FICTIONAL", formulaVersion: "v1" });
  });
  it("① Ban plan 前 3 名＋Bait Watch", () => {
    expect(d.banPlan.top.map(b => b.name)).toEqual(["Leona", "Zeri", "LeBlanc"]);
    expect(d.banPlan.top[0]!.oppDebtBan).toBeCloseTo(81.26, 2);
    expect(d.banPlan.baitWatch).toEqual([{ championId: "LeeSin", name: "Lee Sin", counterHint: "Poppy" }]);
  });
  it("② picks", () => {
    expect(d.picks.playNow.map(p => p.name)).toEqual(["Hwei"]);
    expect(d.picks.playNow[0]!.netPickScore).toBeCloseTo(23.11, 2);
    expect(d.picks.hold.map(p => p.name)).toEqual(["Azir"]);
    expect(d.picks.hold[0]!.draftDebt).toBeCloseTo(71.17, 2);
    expect(d.picks.conditional.slice(0, 3).map(p => p.name)).toEqual(["Wukong", "Jarvan IV", "Xayah"]);
  });
  it("③ protect", () => {
    expect(d.protect.playerHandle).toBe("Bastion");
    expect(d.protect.rEff).toBeCloseTo(1.85, 2);
    expect(d.protect.flexChampionName).toBe("Aurora");
  });
  it("④ matrix 8 列，Ban Leona 後 Engage／Frontline 破產", () => {
    expect(d.matrix).toHaveLength(8);
    const engage = d.matrix.find(r => r.tag === "ENGAGE")!;
    expect(engage.redAfterBan).toBeCloseTo(0.875, 3);
    expect(engage.redAfterBanBand).toBe("BANKRUPT");
    expect(d.matrix.find(r => r.tag === "FRONTLINE")!.redAfterBanBand).toBe("BANKRUPT");
  });
  it("⑤ flips：1:2 Unlock Azir +88.82／Debt 16.95；2:2 全部 debt = 0", () => {
    const [f12, f22] = d.flips;
    expect(f12!.scoreState).toBe("1:2");
    expect(f12!.pick!.kind).toBe("UNLOCK");
    expect(f12!.pick!.name).toBe("Azir");
    expect(f12!.pick!.netPickScore).toBeCloseTo(88.82, 2);
    expect(f12!.pick!.draftDebt).toBeCloseTo(16.95, 2);
    expect(f12!.allDebtZero).toBe(false);
    expect(f22!.scoreState).toBe("2:2");
    expect(f22!.allDebtZero).toBe(true);
  });
  it("⑥ overrides 群組", () => {
    const m = Object.fromEntries(d.overrides.map(g => [g.label, g.names]));
    expect(m["Reveal Cost"]).toEqual(["Aurora"]);
    expect(m["Draft Insurance"]).toEqual(["Poppy"]);
    expect(m["Ban Bait"]).toEqual(["Lee Sin"]);
  });
  it("Ban 清單為空時 redAfterBan 等於 red（不丟例外）", () => {
    const st = createDraftStore().getState();
    const ov = structuredClone(st.overrides);
    for (const k of Object.keys(ov.RED)) ov.RED[k] = { ...ov.RED[k]!, status: "IGNORE" };
    const e = computePrepSheet({ ...st, overrides: ov }, AT);
    expect(e.banPlan.top).toEqual([]);
    for (const r of e.matrix) expect(r.redAfterBan).toBe(r.red);
  });
  it("全部我方 IGNORE：flips allDebtZero 為 false（不因空陣列成立）", () => {
    const st = createDraftStore().getState();
    const ov = structuredClone(st.overrides);
    for (const k of Object.keys(ov.BLUE)) ov.BLUE[k] = { ...ov.BLUE[k]!, status: "IGNORE" };
    const e = computePrepSheet({ ...st, overrides: ov }, AT);
    expect(e.flips.map(f => f.allDebtZero)).toEqual([false, false]);
  });
});

describe("buildPrepSheetData（BO3）", () => {
  it("BO3 不丟例外，flips 用 0:1、1:1", () => {
    const st = createDraftStore().getState();
    const ds = { ...st.dataset, format: "BO3" as const, completedGames: st.dataset.completedGames.slice(0, 2) };
    const e = computePrepSheet({ dataset: ds, scoreState: "1:1", overrides: st.overrides }, AT);
    expect(e.flips.map(f => f.scoreState)).toEqual(["0:1", "1:1"]);
    expect(e.flips[1]!.allDebtZero).toBe(true);
  });
});
