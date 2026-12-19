// T1 實作：逐行串流讀取 .jsonl／.jsonl.zst（fzstd）／資料夾（遞迴，依檔名排序）
export async function* readLines(input: string): AsyncGenerator<{ file: string; lineNo: number; line: string }> {
  void input;
  throw new Error("not implemented");
}
