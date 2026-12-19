// Block 03 檢查點（docs/04）：透過 store 切比分，War Room 三張卡的 headline／數字與 docs/02 §5.3 一致。
import { describe, expect, it } from "vitest";
import { selectWarRoom } from "../engine/reasons";
import { computeFromState } from "./selectors";
import { createDraftStore } from "./useDraftStore";

describe("Block 03 checkpoint：store → War Room", () => {
  it("2:1 預設：Ban Leona / Hold Azir（Play instead Hwei）/ Protect Bastion", () => {
    const store = createDraftStore();
    const war = selectWarRoom(computeFromState(store.getState()));
    expect(war.ban?.championId).toBe("Leona");
    expect(war.ban?.oppDebtBan).toBeCloseTo(81.2595, 3);
    expect(war.ban?.headline).toBe("Ban Leona: Marrow has 0 Comfort left and APX goes bankrupt on Engage & Frontline.");
    expect(war.pick?.kind).toBe("HOLD");
    expect(war.pick?.championId).toBe("Azir");
    expect(war.pick?.draftDebt).toBeCloseTo(71.1723, 3);
    expect(war.pick?.playInstead?.championId).toBe("Hwei");
    expect(war.pick?.playInstead?.netPickScore).toBeCloseTo(23.1111, 3);
    expect(war.pick?.headline).toBe(
      "Hold Azir: picking it now costs 71.17 Draft Debt — Soren drops to 1.45 comfort and Scaling goes BANKRUPT for Game 5.");
    expect(war.protect.playerId).toBe("smb-top");
    expect(war.protect.rEff).toBeCloseTo(1.85, 6);
    expect(war.protect.headline).toBe(
      "Protect Bastion: thinnest pool on our side (1.85 comfort left). Don't flex Aurora away from Bastion.");
  });

  it("setScore(\"1:2\")：卡 2 變成 UNLOCK AZIR · Debt 16.95 · +88.82 net", () => {
    const store = createDraftStore();
    store.getState().setScore("1:2");
    const war = selectWarRoom(computeFromState(store.getState()));
    expect(war.pick?.kind).toBe("UNLOCK");
    expect(war.pick?.championId).toBe("Azir");
    expect(war.pick?.draftDebt).toBeCloseTo(16.9458, 3);
    expect(war.pick?.netPickScore).toBeCloseTo(88.8163, 3);
    expect(war.pick?.headline).toBe("Unlock Azir: at 1:2, Game 5 debt is only 16.95. Play your ace now (+88.82 net).");
    expect(war.ban?.championId).toBe("Leona");
  });

  it("store 設 RED Lulu 為 MUST_BAN → 卡 1 改釘選 Lulu", () => {
    const store = createDraftStore();
    store.getState().setStatus("RED", "Lulu", "MUST_BAN");
    const war = selectWarRoom(computeFromState(store.getState()));
    expect(war.ban?.championId).toBe("Lulu");
    expect(war.ban?.pinned).toBe(true);
  });
});
