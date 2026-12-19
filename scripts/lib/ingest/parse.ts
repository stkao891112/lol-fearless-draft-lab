// T1 實作：解析一行 JSONL → RawGameLine（只保留合約欄位，其餘丟棄）
import type { RawGameLine } from "../types.ts";

/** 空白行回傳 null；JSON 壞掉或缺必要欄位 → throw Error(`line ${lineNo}: ...`) */
export function parseGameLine(line: string, lineNo: number): RawGameLine | null {
  void line; void lineNo;
  throw new Error("not implemented");
}
