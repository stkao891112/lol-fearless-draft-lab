// T2 實作：docs/02 §6.2 合規檢查（純函式）
import type { ComplianceInput, Violation } from "../types.ts";

export function checkCompliance(input: ComplianceInput): Violation[] {
  void input;
  throw new Error("not implemented");
}

/** 0 違規 → `✔ Compliance OK (N tracked files scanned)`；否則每條一行 `✖ <rule>: <path>`（有 detail 時 `✖ <rule>: <path> (<detail>)`） */
export function formatReport(violations: Violation[], scanned: number): string {
  void violations; void scanned;
  throw new Error("not implemented");
}
