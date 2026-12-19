// Block 05 T4 實作（stub 由 T0 主管建立，簽名不可改）
// 回傳要展開到英雄卡上的事件：onContextMenu（右鍵）、onPointerDown/Up/Leave（長按 500ms）。
// 長按觸發後要讓接下來的 click 不開 Evidence Card：回傳 consumeClick()，卡片 onClick 先呼叫它，回 true 就略過。
import type { Side } from "../../data/schema";
import type { OverrideTarget } from "./OverridePopover";

export const LONG_PRESS_MS = 500;

export interface OverrideTriggerHandlers {
  onContextMenu: (e: React.MouseEvent) => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerLeave: () => void;
  consumeClick: () => boolean;
}

export function useOverrideTrigger(
  _side: Side, _championId: string, _open: (t: OverrideTarget) => void,
): OverrideTriggerHandlers {
  return {
    onContextMenu: () => {}, onPointerDown: () => {}, onPointerUp: () => {},
    onPointerLeave: () => {}, consumeClick: () => false,
  };
}
