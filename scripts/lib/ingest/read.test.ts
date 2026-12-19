// readLines：.jsonl、.jsonl.zst（串流解壓）、資料夾遞迴＋排序
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zstdCompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readLines } from "./read.ts";

async function collect(input: string) {
  const out: string[] = [];
  for await (const r of readLines(input)) out.push(`${r.file.replace(/\\/g, "/").split("/").pop()}:${r.lineNo}:${r.line}`);
  return out;
}

describe("readLines", () => {
  const dir = mkdtempSync(join(tmpdir(), "fdl-read-"));
  writeFileSync(join(dir, "b.jsonl"), "b1\r\nb2\n");
  mkdirSync(join(dir, "sub"));
  writeFileSync(join(dir, "sub", "c.jsonl.zst"), zstdCompressSync(Buffer.from("c1\nc2\n" + "x".repeat(200000) + "\n")));
  writeFileSync(join(dir, "a.jsonl"), "a1\n");
  writeFileSync(join(dir, "notes.txt"), "skip");

  it("單一 .jsonl，CRLF 也切對", async () => {
    expect(await collect(join(dir, "b.jsonl"))).toEqual(["b.jsonl:1:b1", "b.jsonl:2:b2"]);
  });
  it(".zst 解壓後逐行（含 200KB 長行，跨多個 chunk）", async () => {
    const lines = await collect(join(dir, "sub", "c.jsonl.zst"));
    expect(lines.slice(0, 2)).toEqual(["c.jsonl.zst:1:c1", "c.jsonl.zst:2:c2"]);
    expect(lines[2]!.length).toBe("c.jsonl.zst:3:".length + 200000);
  });
  it("資料夾遞迴、依路徑排序、略過非 .jsonl 檔，行號每檔重算", async () => {
    const files = (await collect(dir)).map((l) => l.split(":").slice(0, 2).join(":"));
    expect(files).toEqual(["a.jsonl:1", "b.jsonl:1", "b.jsonl:2", "c.jsonl.zst:1", "c.jsonl.zst:2", "c.jsonl.zst:3"]);
  });
});
