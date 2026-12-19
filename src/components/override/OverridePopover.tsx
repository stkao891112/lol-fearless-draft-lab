// Block 05 T4 實作（stub 由 T0 主管建立，props 簽名不可改）｜docs/02 §4.1、§5.2
// 上排組 A 單選（含 Clear）、下排組 B 勾選；不適用陣營的選項不顯示。只呼叫 store 的 setStatus／toggleTag。
import { useEffect, useRef } from "react";
import type { OverrideStatus, Side, TacticalTag } from "../../data/schema";
import { useDraftStore } from "../../store/useDraftStore";

export interface OverrideTarget { side: Side; championId: string; x: number; y: number }

interface OverridePopoverProps {
  target: OverrideTarget | null;   // null = 關閉
  onClose: () => void;             // 點外面、Esc 都要呼叫
}

/** 彈出框預估尺寸（happy-dom 量不到尺寸，故用固定值夾邊界） */
const POPOVER_W = 320;
const POPOVER_H = 168;
const MARGIN = 8;

interface StatusOption { value: OverrideStatus | null; label: string }
interface TagOption { value: TacticalTag; label: string }

const RED_STATUS: readonly StatusOption[] = [
  { value: "MUST_BAN", label: "Must Ban" },
  { value: "COMFORT", label: "Comfort" },
  { value: "BACKUP", label: "Backup" },
  { value: "IGNORE", label: "Ignore" },
  { value: null, label: "Clear" },
];

const BLUE_STATUS: readonly StatusOption[] = [
  { value: "COMFORT", label: "Comfort" },
  { value: "BACKUP", label: "Backup" },
  { value: "IGNORE", label: "Ignore" },
  { value: null, label: "Clear" },
];

const RED_TAGS: readonly TagOption[] = [{ value: "BAN_BAIT", label: "Ban Bait" }];

const BLUE_TAGS: readonly TagOption[] = [
  { value: "REVEAL_COST", label: "Reveal Cost" },
  { value: "DRAFT_INSURANCE", label: "Draft Insurance" },
];

function clampToViewport(v: number, size: number, viewport: number): number {
  return Math.max(0, Math.min(v, viewport - size - MARGIN));
}

export function OverridePopover({ target, onClose }: OverridePopoverProps) {
  const dataset = useDraftStore(s => s.dataset);
  const overrides = useDraftStore(s => s.overrides);
  const setStatus = useDraftStore(s => s.setStatus);
  const toggleTag = useDraftStore(s => s.toggleTag);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (target === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onPointerDown = (e: PointerEvent) => {
      const box = boxRef.current;
      if (box !== null && e.target instanceof Node && box.contains(e.target)) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [target, onClose]);

  if (target === null) return null;

  const { side, championId } = target;
  const name = dataset.champions.find(c => c.id === championId)?.name ?? championId;
  const current = overrides[side][championId];
  const status = current?.status ?? null;
  const tags = current?.tags ?? [];

  const statusOptions = side === "RED" ? RED_STATUS : BLUE_STATUS;
  const tagOptions = side === "RED" ? RED_TAGS : BLUE_TAGS;

  const left = clampToViewport(target.x, POPOVER_W, window.innerWidth);
  const top = clampToViewport(target.y, POPOVER_H, window.innerHeight);

  return (
    <div
      ref={boxRef}
      role="dialog"
      aria-label={`Override ${name}`}
      style={{ position: "fixed", left, top, width: POPOVER_W }}
      className="z-50 rounded border border-line bg-bg p-3 text-xs text-text shadow-lg"
    >
      <div role="radiogroup" aria-label="Coach status" className="flex flex-wrap gap-1">
        {statusOptions.map(opt => (
          <label
            key={opt.label}
            className="flex cursor-pointer items-center gap-1 rounded border border-line px-1.5 py-1 hover:border-muted"
          >
            <input
              type="radio"
              name={`override-status-${side}-${championId}`}
              checked={status === opt.value}
              onChange={() => setStatus(side, championId, opt.value)}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
      <div role="group" aria-label="Tactical tags" className="mt-2 flex flex-wrap gap-1">
        {tagOptions.map(opt => (
          <label
            key={opt.value}
            className="flex cursor-pointer items-center gap-1 rounded border border-line px-1.5 py-1 hover:border-muted"
          >
            <input
              type="checkbox"
              checked={tags.includes(opt.value)}
              onChange={() => toggleTag(side, championId, opt.value)}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
