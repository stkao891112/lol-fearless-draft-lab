// @vitest-environment happy-dom
// Block 05 T4：OverridePopover 互動測試（docs/02 §4.1、§5.2）
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { draftStore } from "../../store/useDraftStore";
import { OverridePopover } from "./OverridePopover";

beforeEach(() => { draftStore.getState().resetDemo(); });
afterEach(() => { cleanup(); });

describe("OverridePopover", () => {
  it("target 為 null 時不 render", () => {
    const { container } = render(<OverridePopover target={null} onClose={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it("RED Leona：只顯示 RED 可用的選項", () => {
    render(<OverridePopover target={{ side: "RED", championId: "Leona", x: 10, y: 10 }} onClose={() => {}} />);
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Override Leona");
    expect(screen.getByText("Must Ban")).toBeTruthy();
    expect(screen.getByText("Ban Bait")).toBeTruthy();
    expect(screen.queryByText("Reveal Cost")).toBeNull();
    expect(screen.queryByText("Draft Insurance")).toBeNull();
  });

  it("BLUE Azir：只顯示 BLUE 可用的選項", () => {
    render(<OverridePopover target={{ side: "BLUE", championId: "Azir", x: 10, y: 10 }} onClose={() => {}} />);
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Override Azir");
    expect(screen.getByText("Reveal Cost")).toBeTruthy();
    expect(screen.getByText("Draft Insurance")).toBeTruthy();
    expect(screen.queryByText("Must Ban")).toBeNull();
    expect(screen.queryByText("Ban Bait")).toBeNull();
  });

  it("定位夾在視窗內，不超出右／下邊界", () => {
    render(
      <OverridePopover
        target={{ side: "RED", championId: "Leona", x: window.innerWidth + 500, y: window.innerHeight + 500 }}
        onClose={() => {}}
      />,
    );
    const box = screen.getByRole("dialog");
    const left = Number.parseFloat(box.style.left);
    const top = Number.parseFloat(box.style.top);
    expect(box.style.position).toBe("fixed");
    expect(left).toBeLessThanOrEqual(window.innerWidth);
    expect(top).toBeLessThanOrEqual(window.innerHeight);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(top).toBeGreaterThanOrEqual(0);
  });

  it("RED LeeSin：Ban Bait 已勾選；點 Must Ban 清掉 Ban Bait 並 toast", () => {
    render(<OverridePopover target={{ side: "RED", championId: "LeeSin", x: 10, y: 10 }} onClose={() => {}} />);
    expect(screen.getByRole("checkbox", { name: "Ban Bait", checked: true })).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "Must Ban" }));

    const ov = draftStore.getState().overrides.RED.LeeSin;
    expect(ov?.status).toBe("MUST_BAN");
    expect(ov?.tags.includes("BAN_BAIT")).toBe(false);
    const toasts = draftStore.getState().toasts;
    expect(toasts[toasts.length - 1]?.message).toBe("Must Ban cleared Ban Bait");
    // popover 保持開啟
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("點 Clear → status 變 null", () => {
    render(<OverridePopover target={{ side: "RED", championId: "LeeSin", x: 10, y: 10 }} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: "Must Ban" }));
    expect(draftStore.getState().overrides.RED.LeeSin?.status).toBe("MUST_BAN");
    fireEvent.click(screen.getByRole("radio", { name: "Clear" }));
    expect(draftStore.getState().overrides.RED.LeeSin?.status).toBeNull();
  });

  it("status null 時 Clear 為選中", () => {
    render(<OverridePopover target={{ side: "BLUE", championId: "Azir", x: 10, y: 10 }} onClose={() => {}} />);
    expect(screen.getByRole("radio", { name: "Clear", checked: true })).toBeTruthy();
  });

  it("點 checkbox 會 toggleTag，popover 保持開啟", () => {
    render(<OverridePopover target={{ side: "BLUE", championId: "Azir", x: 10, y: 10 }} onClose={() => {}} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Reveal Cost" }));
    expect(draftStore.getState().overrides.BLUE.Azir?.tags.includes("REVEAL_COST")).toBe(true);
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("Esc 與 popover 外 pointerdown 會呼叫 onClose", () => {
    const onClose = vi.fn();
    render(<OverridePopover target={{ side: "RED", championId: "Leona", x: 10, y: 10 }} onClose={onClose} />);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("popover 內 pointerdown 不會關閉", () => {
    const onClose = vi.fn();
    render(<OverridePopover target={{ side: "RED", championId: "Leona", x: 10, y: 10 }} onClose={onClose} />);
    fireEvent.pointerDown(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
  });
});
