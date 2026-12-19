// Import GRID Summary JSON 對話框（docs/02 §5.2 Import）。
// 讀檔 → JSON.parse → store.importDataset（結構＋語意驗證）；失敗時顯示 issues 並保留現有資料。
import { useEffect, useRef, useState, type ChangeEvent, type JSX } from "react";
import { toast } from "sonner";
import { draftStore } from "../../store/useDraftStore";

export interface ImportDialogProps {
  open: boolean;
  onClose: () => void;
}

const MAX_LISTED = 5;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ImportDialog({ open, onClose }: ImportDialogProps): JSX.Element | null {
  const [issues, setIssues] = useState<string[]>([]);
  // onClose 存 ref，避免 inline arrow 讓 effect 每次 render 重跑而清掉錯誤訊息
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // 每次選檔／關閉遞增；await 回來時序號不符就丟棄（連續上傳、讀檔中按 Cancel；DeepSeek B08 #3）
  const requestRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setIssues([]);
    const focusables = (): HTMLElement[] =>
      Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []);
    (focusables()[0] ?? inputRef.current)?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onCloseRef.current(); return; }
      if (e.key !== "Tab") return;
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      const inside = dialogRef.current?.contains(active) === true;
      if (e.shiftKey) {
        if (!inside || active === first) { e.preventDefault(); last.focus(); }
      } else if (!inside || active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      requestRef.current += 1;
      previouslyFocused?.focus(); // 關閉後焦點回到開啟前的元素
    };
  }, [open]);

  if (!open) return null;

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    const req = ++requestRef.current;
    let text: string;
    try {
      text = await file.text();
    } catch (err) {
      if (req !== requestRef.current) return;
      setIssues([`(root): Could not read file — ${err instanceof Error ? err.message : String(err)}`]);
      return;
    } finally {
      input.value = ""; // 同一檔案修正後可再次選取（DeepSeek B08 #5）
    }
    if (req !== requestRef.current) return;

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setIssues([`(root): Invalid JSON — ${message}`]);
      return;
    }

    const result = draftStore.getState().importDataset(json);
    if (result.ok) {
      setIssues([]);
      toast.success(`Imported: ${draftStore.getState().dataset.seriesId}`);
      onClose();
      return;
    }
    setIssues(result.issues);
  };

  const copyErrors = async () => {
    try {
      await navigator.clipboard.writeText(issues.join("\n"));
      toast.success("Errors copied");
    } catch {
      toast.error("Could not copy errors");
    }
  };

  const listed = issues.slice(0, MAX_LISTED);
  const hidden = issues.length - listed.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80">
      <div
        role="dialog"
        ref={dialogRef}
        aria-modal="true"
        aria-label="Import GRID Summary JSON"
        className="w-full max-w-lg rounded-lg border border-line bg-panel p-5 text-text"
      >
        <h2 className="text-lg font-semibold">Import GRID Summary JSON</h2>

        <input
          type="file"
          accept=".json,application/json"
          ref={inputRef}
          aria-label="Choose JSON file"
          onChange={handleFile}
          className="mt-4 block w-full text-sm text-muted"
        />

        {issues.length > 0 && (
          <div role="alert" className="mt-4 rounded border border-red-side bg-red-side/10 p-3">
            <p className="text-sm font-semibold text-red-side">
              {`Import failed — ${issues.length} issues. Your current data was kept.`}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text">
              {listed.map((issue, i) => (
                <li key={i}>{issue}</li>
              ))}
            </ul>
            {hidden > 0 && <p className="mt-2 text-sm text-muted">{`…and ${hidden} more`}</p>}
            <button
              type="button"
              onClick={copyErrors}
              className="mt-3 rounded border border-line px-3 py-1 text-sm hover:bg-bg"
            >
              Copy errors
            </button>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-line px-3 py-1 text-sm hover:bg-bg"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
