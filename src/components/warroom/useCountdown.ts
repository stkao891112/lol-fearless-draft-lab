// Block 06 T1：90 秒倒數（docs/02 §5.3）。純 UI 狀態，不進 store——切走畫面即卸載、重新從 90 開始。
import { useCallback, useEffect, useState } from "react";

export const WAR_ROOM_SECONDS = 90;

export interface Countdown {
  /** 剩餘秒數；歸零後停在 0 */
  remaining: number;
  running: boolean;
  /** 開始／暫停；歸零後不再有任何作用（必須按 R 重置） */
  toggle: () => void;
  /** 回到預設秒數並停止 */
  reset: () => void;
}

export function useCountdown(totalSeconds: number = WAR_ROOM_SECONDS): Countdown {
  const [remaining, setRemaining] = useState(totalSeconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining(prev => (prev <= 0 ? 0 : prev - 1));
    }, 1000);
    return () => { window.clearInterval(id); }; // 卸載（切到別的畫面）即停止，不背景倒數
  }, [running]);

  // 歸零：停在 0，不再做任何事（不自動跳畫面、不自動選牌）
  useEffect(() => {
    if (remaining === 0) setRunning(false);
  }, [remaining]);

  const toggle = useCallback(() => {
    if (remaining <= 0) return;
    setRunning(r => !r);
  }, [remaining]);

  const reset = useCallback(() => {
    setRunning(false);
    setRemaining(totalSeconds);
  }, [totalSeconds]);

  return { remaining, running, toggle, reset };
}

/** 90 → "01:30" */
export function formatClock(seconds: number): string {
  const s = Math.max(0, seconds);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
