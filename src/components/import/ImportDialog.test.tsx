// @vitest-environment happy-dom
import { useState } from "react";
import { toast } from "sonner";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import demoJson from "../../data/demo-bo5-game4.json";
import { SeriesDatasetSchema } from "../../data/schema";
import { draftStore } from "../../store/useDraftStore";
import { ImportDialog } from "./ImportDialog";

const fileOf = (content: string): File =>
  new File([content], "grid-summary.json", { type: "application/json" });

const upload = (content: string) => {
  const input = screen.getByLabelText("Choose JSON file");
  fireEvent.change(input, { target: { files: [fileOf(content)] } });
};

beforeEach(() => {
  draftStore.getState().resetDemo();
});
afterEach(() => {
  toast.dismiss();
  cleanup();
});

describe("ImportDialog", () => {
  it("open=false 不渲染", () => {
    const { container } = render(<ImportDialog open={false} onClose={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it("壞 JSON → Import failed — 1 issues. Your current data was kept.", async () => {
    render(<ImportDialog open onClose={() => {}} />);
    upload("{not json at all");
    expect(
      await screen.findByText("Import failed — 1 issues. Your current data was kept."),
    ).toBeTruthy();
    expect(screen.getByRole("alert")).toBeTruthy();
  });

  it("7 個 issue → 只列 5 個＋…and 2 more", async () => {
    const bad = SeriesDatasetSchema.parse(structuredClone(demoJson));
    // 8 個相同 Ban → 索引 1..7 共 7 個 duplicate issue
    bad.currentBans = Array.from({ length: 8 }, () => "Leona");
    render(<ImportDialog open onClose={() => {}} />);
    upload(JSON.stringify(bad));

    expect(
      await screen.findByText("Import failed — 7 issues. Your current data was kept."),
    ).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items.length).toBe(5);
    expect(items[0]?.textContent).toBe("currentBans.1: duplicate ban Leona");
    expect(items[4]?.textContent).toBe("currentBans.5: duplicate ban Leona");
    expect(screen.getByText("…and 2 more")).toBeTruthy();
  });

  it("合法檔 → onClose 被呼叫", async () => {
    const onClose = vi.fn();
    render(<ImportDialog open onClose={onClose} />);
    upload(JSON.stringify(demoJson));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("Copy errors 寫入剪貼簿", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<ImportDialog open onClose={() => {}} />);
    upload("{not json at all");
    await screen.findByRole("alert");
    fireEvent.click(screen.getByText("Copy errors"));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0]?.[0]).toContain("(root): Invalid JSON —");
  });

  it("Esc 與 Cancel 呼叫 onClose", () => {
    const onClose = vi.fn();
    render(<ImportDialog open onClose={onClose} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Cancel"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("關閉後再上傳不殘留舊錯誤（重新開啟即清空）", async () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      return <ImportDialog open={open} onClose={() => setOpen(false)} />;
    }
    render(<Harness />);
    upload("{not json at all");
    await screen.findByRole("alert");
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
