// @vitest-environment happy-dom
// Block 05 T4：useOverrideTrigger（右鍵／長按 500ms）測試
import { act, cleanup, renderHook } from "@testing-library/react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { LONG_PRESS_MS, useOverrideTrigger } from "./useOverrideTrigger";

beforeEach(() => { draftStore.getState().resetDemo(); vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

// handler 只讀 button／clientX／clientY／preventDefault；React 合成事件無法在測試中直接建構，
// 故以真實 DOM 事件轉型（唯一必要的 as）。
function pointerDown(init: { button: number; clientX: number; clientY: number }): ReactPointerEvent {
  return new MouseEvent("pointerdown", { ...init, bubbles: true, cancelable: true }) as unknown as ReactPointerEvent;
}

function contextMenu(init: { clientX: number; clientY: number }): ReactMouseEvent {
  return new MouseEvent("contextmenu", { ...init, bubbles: true, cancelable: true }) as unknown as ReactMouseEvent;
}

describe("useOverrideTrigger", () => {
  it("長按滿 500ms 才 open，座標取按下時的位置", () => {
    const open = vi.fn();
    const { result } = renderHook(() => useOverrideTrigger("RED", "Leona", open));

    act(() => { result.current.onPointerDown(pointerDown({ button: 0, clientX: 120, clientY: 240 })); });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS - 1); });
    expect(open).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith({ side: "RED", championId: "Leona", x: 120, y: 240 });
  });

  it("consumeClick 長按後回 true 一次，之後回 false", () => {
    const open = vi.fn();
    const { result } = renderHook(() => useOverrideTrigger("BLUE", "Azir", open));

    expect(result.current.consumeClick()).toBe(false);
    act(() => { result.current.onPointerDown(pointerDown({ button: 0, clientX: 1, clientY: 2 })); });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS); });
    expect(result.current.consumeClick()).toBe(true);
    expect(result.current.consumeClick()).toBe(false);
  });

  it("時間到之前 pointerup 會取消長按", () => {
    const open = vi.fn();
    const { result } = renderHook(() => useOverrideTrigger("RED", "Leona", open));

    act(() => { result.current.onPointerDown(pointerDown({ button: 0, clientX: 1, clientY: 2 })); });
    act(() => { vi.advanceTimersByTime(300); });
    act(() => { result.current.onPointerUp(); });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS); });
    expect(open).not.toHaveBeenCalled();
    expect(result.current.consumeClick()).toBe(false);
  });

  it("時間到之前 pointerleave 會取消長按", () => {
    const open = vi.fn();
    const { result } = renderHook(() => useOverrideTrigger("RED", "Leona", open));

    act(() => { result.current.onPointerDown(pointerDown({ button: 0, clientX: 1, clientY: 2 })); });
    act(() => { result.current.onPointerLeave(); });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS); });
    expect(open).not.toHaveBeenCalled();
  });

  it("右鍵 contextmenu 會 open 並 preventDefault", () => {
    const open = vi.fn();
    const { result } = renderHook(() => useOverrideTrigger("BLUE", "Azir", open));

    const e = contextMenu({ clientX: 33, clientY: 44 });
    act(() => { result.current.onContextMenu(e); });
    expect(open).toHaveBeenCalledWith({ side: "BLUE", championId: "Azir", x: 33, y: 44 });
    expect(e.defaultPrevented).toBe(true);
  });

  it("非主鍵（button=2）的 pointerdown 不啟動長按", () => {
    const open = vi.fn();
    const { result } = renderHook(() => useOverrideTrigger("RED", "Leona", open));

    act(() => { result.current.onPointerDown(pointerDown({ button: 2, clientX: 1, clientY: 2 })); });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS); });
    expect(open).not.toHaveBeenCalled();
  });

  it("unmount 時清除計時器", () => {
    const open = vi.fn();
    const { result, unmount } = renderHook(() => useOverrideTrigger("RED", "Leona", open));

    act(() => { result.current.onPointerDown(pointerDown({ button: 0, clientX: 1, clientY: 2 })); });
    unmount();
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS); });
    expect(open).not.toHaveBeenCalled();
  });
});
