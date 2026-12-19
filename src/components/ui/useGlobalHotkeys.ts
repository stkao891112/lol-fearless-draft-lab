// Block 06 T0：§5.2 全域快捷鍵（1–9 比分、W／P／M 切換畫面）。原在 SeriesScoreboard，
// 但 Scoreboard 只在 Main Board 顯示，切到 War Room／Prep 會失效，所以移到 App 層。
import { useEffect } from "react";
import { draftStore, useDraftStore } from "../../store/useDraftStore";
import { scoresFor } from "./constants";

/** 焦點在可輸入元素時不觸發快捷鍵（避免打字誤觸） */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function useGlobalHotkeys(): void {
  const format = useDraftStore((s) => s.dataset.format);
  const setScore = useDraftStore((s) => s.setScore);
  const setView = useDraftStore((s) => s.setView);

  useEffect(() => {
    const scores = scoresFor(format);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      // 互動式對話框（aria-modal）開著時，數字／W／P／M 不可穿透改到背後畫面（DeepSeek B08 #4）
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      // §5.5：War Room／Prep 按 Esc 回 Main；Main 下不處理（留給 EvidenceCard／OverridePopover）；
      // 畫面內對話框自己處理 Esc 時會 preventDefault，這裡就不動作
      if (e.key === "Escape") {
        if (!e.defaultPrevented) {
          const v = draftStore.getState().view;
          if (v === "WAR_ROOM" || v === "PREP") setView("MAIN");
        }
        return;
      }
      const key = e.key;
      if (key.length === 1 && key >= "1" && key <= "9") {
        const target = scores[Number(key) - 1];
        if (target !== undefined) setScore(target); // BO3 只有 4 顆 → 5–9 無作用
        return;
      }
      const lower = key.toLowerCase();
      if (lower === "w") setView("WAR_ROOM");
      else if (lower === "p") setView("PREP");
      else if (lower === "m") setView("MAIN");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [format, setScore, setView]);
}
