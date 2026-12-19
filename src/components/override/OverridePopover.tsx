// Block 05 T4 實作（stub 由 T0 主管建立，props 簽名不可改）｜docs/02 §4.1、§5.2
// 上排組 A 單選（含 Clear）、下排組 B 勾選；不適用陣營的選項不顯示。只呼叫 store 的 setStatus／toggleTag。
import type { Side } from "../../data/schema";

export interface OverrideTarget { side: Side; championId: string; x: number; y: number }

interface OverridePopoverProps {
  target: OverrideTarget | null;   // null = 關閉
  onClose: () => void;             // 點外面、Esc 都要呼叫
}

export function OverridePopover(_props: OverridePopoverProps) {
  return null;
}
