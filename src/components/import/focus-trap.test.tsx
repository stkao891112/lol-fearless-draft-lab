// @vitest-environment happy-dom
// ImportDialog 焦點鎖定（focus trap）回歸測試：
//  開啟時焦點移入對話框、Tab 從最後繞回第一、Shift+Tab 從第一跳到最後、關閉後焦點回到觸發按鈕。
import { useState } from "react";
import { toast } from "sonner";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ImportDialog } from "./ImportDialog";

afterEach(() => {
  toast.dismiss();
  cleanup();
});

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => { setOpen(true); }}>Import</button>
      <ImportDialog open={open} onClose={() => { setOpen(false); }} />
    </>
  );
}

const trigger = () => screen.getByText("Import");
const fileInput = () => screen.getByLabelText("Choose JSON file");
const cancelButton = () => screen.getByText("Cancel");

describe("ImportDialog focus trap", () => {
  it("開啟後焦點在對話框內（第一個可聚焦元素）", () => {
    render(<Harness />);
    trigger().focus();
    fireEvent.click(trigger());

    const dialog = screen.getByRole("dialog");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(fileInput());
  });

  it("Tab 在最後一個可聚焦元素時回到第一個", () => {
    render(<Harness />);
    fireEvent.click(trigger());

    cancelButton().focus();
    expect(document.activeElement).toBe(cancelButton());
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(fileInput());
  });

  it("Shift+Tab 在第一個可聚焦元素時跳到最後一個", () => {
    render(<Harness />);
    fireEvent.click(trigger());

    fileInput().focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(cancelButton());
  });

  it("關閉後焦點回到開啟前的觸發按鈕", () => {
    render(<Harness />);
    trigger().focus();
    fireEvent.click(trigger());
    expect(document.activeElement).toBe(fileInput());

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it("連續開關兩次後焦點仍正確", () => {
    render(<Harness />);

    for (let i = 0; i < 2; i += 1) {
      trigger().focus();
      fireEvent.click(trigger());
      expect(document.activeElement).toBe(fileInput());
      fireEvent.click(cancelButton());
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(document.activeElement).toBe(trigger());
    }
  });
});
