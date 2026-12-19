// 逐行串流讀取 .jsonl／.jsonl.zst（fzstd 串流解壓）／資料夾（遞迴，依路徑排序）
import { createReadStream, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { Decompress } from "fzstd";

const isInput = (f: string) => /\.jsonl(\.zst)?$/i.test(f);

function listFiles(input: string): string[] {
  if (!statSync(input).isDirectory()) return [input];
  return readdirSync(input, { withFileTypes: true })
    .flatMap((e) => {
      const p = join(input, e.name);
      return e.isDirectory() ? listFiles(p) : isInput(e.name) ? [p] : [];
    })
    .sort();
}

async function* zstdStream(file: string): AsyncGenerator<Uint8Array> {
  const queue: Uint8Array[] = [];
  const d = new Decompress((chunk) => { queue.push(chunk); });
  for await (const buf of createReadStream(file)) {
    d.push(new Uint8Array(buf as Buffer));
    while (queue.length > 0) yield queue.shift()!;
  }
  d.push(new Uint8Array(0), true);
  while (queue.length > 0) yield queue.shift()!;
}

export async function* readLines(input: string): AsyncGenerator<{ file: string; lineNo: number; line: string }> {
  for (const file of listFiles(input)) {
    const source = /\.zst$/i.test(file) ? Readable.from(zstdStream(file)) : createReadStream(file);
    const rl = createInterface({ input: source, crlfDelay: Infinity });
    let lineNo = 0;
    for await (const line of rl) {
      lineNo += 1;
      yield { file, lineNo, line };
    }
  }
}
