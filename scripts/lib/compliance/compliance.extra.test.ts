import { describe, expect, it } from "vitest";
import { checkCompliance } from "./check.ts";

const GI = "data/raw/\n*.zst\n*.jsonl\n*.ndjson\n";
const run = (texts: Record<string, string>, sizes: Record<string, number> = {}) =>
  checkCompliance({
    files: [".gitignore", ...Object.keys(texts)],
    readText: (p) => (p === ".gitignore" ? GI : texts[p] ?? ""),
    sizeOf: (p) => sizes[p] ?? 0,
  }).map((v) => `${v.rule}:${v.path}`);

describe("checkCompliance 補充", () => {
  it("大寫副檔名 .JSONL 也算", () => {
    expect(run({ "A.JSONL": "" })).toEqual(["forbidden-extension:A.JSONL"]);
  });
  it("src/data/sub/x.json：不做 event-keys，但做 file-size", () => {
    expect(run({ "src/data/sub/x.json": '{"events":[]}' }, { "src/data/sub/x.json": 600000 })).toEqual(["file-size:src/data/sub/x.json"]);
  });
  it("src/data 的壞 JSON → event-keys invalid JSON", () => {
    expect(run({ "src/data/bad.json": "{" })).toEqual(["event-keys:src/data/bad.json"]);
  });
  it("金鑰空值後換行不會吃到下一行", () => {
    expect(run({ "x.env": "GRID_" + "API_KEY=\nNEXT=1" })).toEqual([]);
    expect(run({ "x.env": "GRID_" + "API_KEY = k\n" })).toEqual(["secret:x.env"]);
  });
  it("readText 丟錯（二進位）略過", () => {
    const v = checkCompliance({ files: [".gitignore", "img.png"], readText: (p) => { if (p === "img.png") throw new Error("bin"); return GI; }, sizeOf: () => 0 });
    expect(v).toEqual([]);
  });
});

describe("審查修正：路徑大小寫", () => {
  it("Data/Raw/、SRC/DATA/ 也要抓", () => {
    expect(run({ "Data/Raw/x.txt": "", "SRC/DATA/big.json": "{}" }, { "SRC/DATA/big.json": 600000 }))
      .toEqual(["forbidden-path:Data/Raw/x.txt", "file-size:SRC/DATA/big.json"]);
  });
});
