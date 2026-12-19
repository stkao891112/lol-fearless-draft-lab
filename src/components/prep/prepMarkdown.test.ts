// @vitest-environment happy-dom
// Block 06：Prep Sheet → Markdown（docs/02 §5.4 Copy Markdown）
import { describe, expect, it } from "vitest";
import { computePrepSheet } from "../../store/selectors";
import { createDraftStore } from "../../store/useDraftStore";
import { toPrepMarkdown } from "./prepMarkdown";

const AT = "2027-01-01T14:05:00.000Z";
const data = computePrepSheet(createDraftStore().getState(), AT);
const md = toPrepMarkdown(data);

const HEADINGS = [
  "### ① Ban Plan",
  "### ② Our Picks",
  "### ③ Protect",
  "### ④ Function Matrix",
  "### ⑤ Score-State Flips",
  "### ⑥ Coach Overrides",
  "### ⑦ Notes",
];

/** 取出某個小標到下一個小標之間的內容 */
function sectionOf(title: string): string {
  const start = md.indexOf(`### ${title}`);
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = md.slice(start + `### ${title}`.length);
  const next = rest.indexOf("\n### ");
  return next === -1 ? rest : rest.slice(0, next);
}

/** 以 `|` 開頭的資料列（去掉表頭與分隔列） */
function dataRows(section: string): string[] {
  return section
    .split("\n")
    .filter((l) => l.startsWith("|"))
    .slice(2);
}

describe("toPrepMarkdown", () => {
  it("標題行＋說明行", () => {
    expect(md.startsWith("# FEARLESS DRAFT LAB — COACH PREP SHEET")).toBe(true);
    expect(md).toContain("SMB vs APX · Game 4 · Score 2:1");
    expect(md).toContain("Generated ");
    expect(md).toContain("Data: DEMO_FICTIONAL · Formula v1");
  });

  it("7 個區塊小標", () => {
    for (const h of HEADINGS) expect(md).toContain(h);
    expect(md.match(/^### /gm)?.length).toBe(7);
  });

  it("關鍵字串", () => {
    for (const s of [
      "Leona", "81.26", "Hwei", "+23.11", "71.17", "Bastion", "1.85", "88.82",
      "all debt = 0", "Reveal Cost", "Poppy", "Lee Sin",
    ]) {
      expect(md).toContain(s);
    }
    expect(md).toContain("DOUBLE BANKRUPTCY");
  });

  it("① Ban Plan 表格（含 Bait Watch 列）", () => {
    const rows = dataRows(sectionOf("① Ban Plan"));
    expect(rows).toEqual([
      "| Top Bans | #1 Leona 81.26 (DOUBLE BANKRUPTCY) · #2 Zeri · #3 LeBlanc |",
      "| Bait Watch | Lee Sin → Counter ready: Poppy |",
    ]);
  });

  it("② Our Picks 表格三列", () => {
    const rows = dataRows(sectionOf("② Our Picks"));
    expect(rows).toEqual([
      "| PLAY NOW | Hwei (+23.11) |",
      "| HOLD | Azir (Debt 71.17) |",
      "| CONDITIONAL | Wukong, Jarvan IV, Xayah … |",
    ]);
  });

  it("③ Protect 表格", () => {
    expect(dataRows(sectionOf("③ Protect"))).toEqual([
      "| Protect | Bastion (1.85) · Don't flex Aurora away |",
    ]);
  });

  it("④ Function Matrix：4 欄 8 列，每欄都斷言", () => {
    const section = sectionOf("④ Function Matrix");
    const lines = section.split("\n").filter((l) => l.startsWith("|"));
    expect(lines[0]).toBe("| Function | SMB | APX | APX after #1 ban |");
    expect(lines[1]).toBe("| --- | --- | --- | --- |");

    const rows = dataRows(section);
    expect(rows).toHaveLength(8);
    for (const row of rows) {
      expect(row.split("|").filter((c) => c.trim() !== "")).toHaveLength(4);
    }
    expect(rows[0]).toBe("| Engage | 3.75 OK | 1.63 CRITICAL | 0.88 BANKRUPT |");
    expect(rows[1]).toContain("| Frontline |");
    expect(rows[1]).toContain("BANKRUPT");
  });

  it("⑤ Score-State Flips 表格", () => {
    expect(dataRows(sectionOf("⑤ Score-State Flips"))).toEqual([
      "| 1:2 | Unlock Azir (+88.82) |",
      "| 2:2 | all debt = 0 |",
    ]);
  });

  it("⑥ Coach Overrides 表格", () => {
    expect(dataRows(sectionOf("⑥ Coach Overrides"))).toEqual([
      "| Reveal Cost | Aurora |",
      "| Draft Insurance | Poppy |",
      "| Ban Bait | Lee Sin |",
    ]);
  });

  it("⑦ Notes 留空表格一列", () => {
    const rows = dataRows(sectionOf("⑦ Notes"));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toBe("|  |  |");
  });

  it("最下面有免責聲明", () => {
    expect(md).toContain(
      "Fearless Draft Lab isn't endorsed by Riot Games and doesn't reflect the views or opinions"
      + " of Riot Games or anyone officially involved in producing or managing Riot Games properties.",
    );
  });
});
