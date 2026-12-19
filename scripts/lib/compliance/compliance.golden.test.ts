// Block 07 T0 黃金測試（主管撰寫，員工不可改期望值；可另開檔案補測試）
import { describe, expect, it } from "vitest";
import type { ComplianceInput } from "../types.ts";
import { checkCompliance, formatReport } from "./check.ts";

const GOOD_GITIGNORE = "node_modules/\n# GRID\ndata/raw/\n*.zst\n*.jsonl\n*.ndjson\n";
// 金鑰字串用拼接，避免本測試檔本身被 secret 規則抓到
const KEY = "GRID_" + "API_KEY";

function input(texts: Record<string, string>, sizes: Record<string, number> = {}): ComplianceInput {
  return {
    files: Object.keys(texts),
    readText: (p) => texts[p] ?? "",
    sizeOf: (p) => sizes[p] ?? (texts[p] ?? "").length,
  };
}
const base = { ".gitignore": GOOD_GITIGNORE, "src/data/demo.json": '{"a":1}', "README.md": "hi" };
const rules = (t: Record<string, string>, s?: Record<string, number>) =>
  checkCompliance(input({ ...base, ...t }, s)).map((v) => `${v.rule}:${v.path}`);

describe("checkCompliance（docs/02 §6.2）", () => {
  it("乾淨 repo → 0 違規", () => {
    expect(checkCompliance(input(base))).toEqual([]);
  });

  it("禁止副檔名 .jsonl／.ndjson／.zst（含 .jsonl.zst）", () => {
    expect(rules({ "x/a.jsonl": "", "b.ndjson": "", "c.jsonl.zst": "" })).toEqual(
      expect.arrayContaining(["forbidden-extension:x/a.jsonl", "forbidden-extension:b.ndjson", "forbidden-extension:c.jsonl.zst"]),
    );
  });

  it("data/raw/ 底下任何檔案", () => {
    expect(rules({ "data/raw/readme.txt": "" })).toContain("forbidden-path:data/raw/readme.txt");
  });

  it("src/data/ 下單檔 > 512 KB（= 524288 bytes 不算違規）", () => {
    expect(rules({ "src/data/big.json": "{}" }, { "src/data/big.json": 524289 })).toContain("file-size:src/data/big.json");
    expect(rules({ "src/data/ok.json": "{}" }, { "src/data/ok.json": 524288 })).not.toContain("file-size:src/data/ok.json");
    expect(rules({ "public/big.png": "" }, { "public/big.png": 9e6 })).toEqual([]);
  });

  it("src/data/*.json 任意深度出現逐事件鍵名", () => {
    for (const k of ["events", "sequenceNumber", "occurredAt", "seriesState", "position"])
      expect(rules({ "src/data/x.json": JSON.stringify({ a: [{ b: { [k]: 1 } }] }) })).toContain("event-keys:src/data/x.json");
    // 值等於鍵名不算；非 src/data 的 json 不檢查
    expect(rules({ "src/data/y.json": '{"note":"events"}', "docs/z.json": '{"events":[]}' })).toEqual([]);
  });

  it("金鑰：有值才算；.env.example 空值除外；不跨行", () => {
    expect(rules({ "src/a.ts": `const k = "${KEY}=abc123";` })).toContain("secret:src/a.ts");
    expect(rules({ "b.http": "X-API-" + "KEY: zz9" })).toContain("secret:b.http");
    expect(rules({ ".env.example": `${KEY}=\nOTHER=1\n` })).toEqual([]);
    expect(rules({ "docs/c.md": "header 名稱是 x-api-key（說明文字）" })).toEqual([]);
  });

  it(".gitignore 必須有四行（逐行 trim 完全比對）", () => {
    const v = checkCompliance(input({ ...base, ".gitignore": "data/raw/\n*.zst\n# *.jsonl\n" }));
    expect(v.filter((x) => x.rule === "gitignore").map((x) => x.detail).sort()).toEqual(["*.jsonl", "*.ndjson"]);
    expect(v.every((x) => x.rule !== "gitignore" || x.path === ".gitignore")).toBe(true);
  });

  it("沒有 .gitignore → 四行都缺", () => {
    const { ".gitignore": _g, ...rest } = base;
    void _g;
    expect(checkCompliance(input(rest)).filter((x) => x.rule === "gitignore")).toHaveLength(4);
  });
});

describe("formatReport", () => {
  it("通過", () => {
    expect(formatReport([], 87)).toBe("✔ Compliance OK (87 tracked files scanned)");
  });
  it("逐條列出", () => {
    expect(
      formatReport([{ rule: "forbidden-path", path: "data/raw/a" }, { rule: "gitignore", path: ".gitignore", detail: "*.zst" }], 3),
    ).toBe("✖ forbidden-path: data/raw/a\n✖ gitignore: .gitignore (*.zst)");
  });
});
