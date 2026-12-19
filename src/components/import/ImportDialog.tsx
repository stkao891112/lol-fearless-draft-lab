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

export function ImportDialog({ open, onClose }: ImportDialogProps): JSX.Element | null {
  const [issues, setIssues] = useState<string[]>([]);
  // onClose 存 ref，避免 inline arrow 讓 effect 每次 render 重跑而清掉錯誤訊息
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    setIssues([]);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();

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
    await navigator.clipboard.writeText(issues.join("\n"));
    toast.success("Errors copied");
  };

  const listed = issues.slice(0, MAX_LISTED);
  const hidden = issues.length - listed.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80">
      <div
        role="dialog"
        aria-label="Import GRID Summary JSON"
        className="w-full max-w-lg rounded-lg border border-line bg-panel p-5 text-text"
      >
        <h2 className="text-lg font-semibold">Import GRID Summary JSON</h2>

        <input
          type="file"
          accept=".json,application/json"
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
