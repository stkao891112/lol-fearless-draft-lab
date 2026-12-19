// 用法：npm run precommit:check（docs/02 §6.2）
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { checkCompliance, formatReport } from "./lib/compliance/check.ts";

// 從任何子目錄執行都以 repo 根目錄為準
process.chdir(execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim());
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter((f) => f.length > 0)
  .map((f) => f.replace(/\\/g, "/"))
  .filter((f) => existsSync(f)); // 已追蹤但工作區刪除的檔案略過

const violations = checkCompliance({
  files,
  readText: (p) => readFileSync(p, "utf8"),
  sizeOf: (p) => statSync(p).size,
});
console.log(formatReport(violations, files.length));
process.exit(violations.length > 0 ? 1 : 0);
