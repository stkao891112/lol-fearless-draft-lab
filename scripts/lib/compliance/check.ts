// docs/02 §6.2 合規檢查（純函式）
import type { ComplianceInput, Violation } from "../types.ts";

const FORBIDDEN_EXT = [".jsonl", ".ndjson", ".zst"];
const EVENT_KEYS = new Set(["events", "sequenceNumber", "occurredAt", "seriesState", "position"]);
const REQUIRED_IGNORES = ["data/raw/", "*.zst", "*.jsonl", "*.ndjson"];
const MAX_DATA_BYTES = 512 * 1024;
// 規格原文 /x-api-key|.../ 會誤抓說明文件 → 改為「有值才算」；[ \t] 避免跨行
const SECRET_RE = /x-api-key[ \t]*[:=][ \t]*\S+|GRID_API_KEY[ \t]*=[ \t]*\S+/i;

function findEventKey(v: unknown): string | null {
  if (Array.isArray(v)) {
    for (const x of v) { const k = findEventKey(x); if (k !== null) return k; }
  } else if (typeof v === "object" && v !== null) {
    for (const [k, x] of Object.entries(v)) {
      if (EVENT_KEYS.has(k)) return k;
      const inner = findEventKey(x);
      if (inner !== null) return inner;
    }
  }
  return null;
}

export function checkCompliance(input: ComplianceInput): Violation[] {
  const out: Violation[] = [];
  for (const path of input.files) {
    const lower = path.toLowerCase();
    if (FORBIDDEN_EXT.some((e) => lower.endsWith(e))) out.push({ rule: "forbidden-extension", path });
    if (lower.startsWith("data/raw/")) out.push({ rule: "forbidden-path", path });
    if (lower.startsWith("src/data/") && input.sizeOf(path) > MAX_DATA_BYTES) out.push({ rule: "file-size", path });

    let text: string | null;
    try { text = input.readText(path); } catch { text = null; }
    if (text === null) continue;

    if (/^src\/data\/[^/]+\.json$/i.test(path)) {
      try {
        const k = findEventKey(JSON.parse(text));
        if (k !== null) out.push({ rule: "event-keys", path, detail: k });
      } catch {
        out.push({ rule: "event-keys", path, detail: "invalid JSON" });
      }
    }
    if (SECRET_RE.test(text)) out.push({ rule: "secret", path });
  }

  const lines = input.files.includes(".gitignore")
    ? new Set(input.readText(".gitignore").split(/\r?\n/).map((l) => l.trim()))
    : new Set<string>();
  for (const req of REQUIRED_IGNORES) if (!lines.has(req)) out.push({ rule: "gitignore", path: ".gitignore", detail: req });
  return out;
}

/** 0 違規 → `✔ Compliance OK (N tracked files scanned)`；否則每條一行 `✖ <rule>: <path>`（有 detail 時 `✖ <rule>: <path> (<detail>)`） */
export function formatReport(violations: Violation[], scanned: number): string {
  if (violations.length === 0) return `✔ Compliance OK (${scanned} tracked files scanned)`;
  return violations.map((v) => `✖ ${v.rule}: ${v.path}${v.detail === undefined ? "" : ` (${v.detail})`}`).join("\n");
}
