// Block 05 T4 實作（stub 由 T0 主管建立，簽名不可改）
// 回傳要展開到英雄卡上的事件：onContextMenu（右鍵）、onPointerDown/Up/Leave（長按 500ms）。
// 長按觸發後要讓接下來的 click 不開 Evidence Card：回傳 consumeClick()，卡片 onClick 先呼叫它，回 true 就略過。
import { useEffect, useRef } from "react";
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
  side: Side, championId: string, open: (t: OverrideTarget) => void,
): OverrideTriggerHandlers {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justLongPressed = useRef(false);

  const clearTimer = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  return {
    onContextMenu: (e) => {
      e.preventDefault();
      open({ side, championId, x: e.clientX, y: e.clientY });
    },
    onPointerDown: (e) => {
      if (e.button !== 0) return;
      clearTimer();
      const x = e.clientX;
      const y = e.clientY;
      timer.current = setTimeout(() => {
        timer.current = null;
        justLongPressed.current = true;
        open({ side, championId, x, y });
      }, LONG_PRESS_MS);
    },
    onPointerUp: clearTimer,
    onPointerLeave: clearTimer,
    consumeClick: () => {
      if (!justLongPressed.current) return false;
      justLongPressed.current = false;
      return true;
    },
  };
}
