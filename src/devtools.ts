// 開發模式專用：在瀏覽器 console 操作 store、看 headline（docs/04 Block 03 檢查點）。
// 用法：__fdl.store.getState().setScore("1:2"); __fdl.headlines()
import { selectWarRoom } from "./engine/reasons";
import { computeFromState } from "./store/selectors";
import { draftStore } from "./store/useDraftStore";

function headlines() {
  const series = computeFromState(draftStore.getState());
  const war = selectWarRoom(series);
  return {
    score: series.scoreState,
    ban: war.ban && { championId: war.ban.championId, oppDebtBan: war.ban.oppDebtBan, headline: war.ban.headline },
    pick: war.pick && {
      kind: war.pick.kind, championId: war.pick.championId, draftDebt: war.pick.draftDebt,
      netPickScore: war.pick.netPickScore, playInstead: war.pick.playInstead, headline: war.pick.headline,
    },
    protect: { playerId: war.protect.playerId, rEff: war.protect.rEff, headline: war.protect.headline },
  };
}

export const fdlDevtools = { store: draftStore, series: () => computeFromState(draftStore.getState()), headlines };

declare global {
  interface Window { __fdl?: typeof fdlDevtools }
}

export function installDevtools(): void {
  window.__fdl = fdlDevtools;
}
