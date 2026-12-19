// Block 06：Coach Prep Sheet → Markdown（docs/02 §5.4 Copy Markdown）。純函式，簽名固定。
// 版面與畫面（PrepSheet.tsx）共用同一組文字組裝函式，確保列印畫面與 Markdown 一致。
import type { PrepSheetData } from "../../engine/prep";
import { COUNTER_HINT_FALLBACK, fmt2, signed2 } from "../../engine/reasons";
import type { CoverageBand, PickCardKind } from "../../engine/types";

export const PREP_TITLE = "FEARLESS DRAFT LAB — COACH PREP SHEET";

export const PREP_DISCLAIMER =
  "Fearless Draft Lab isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games"
  + " or anyone officially involved in producing or managing Riot Games properties.";

/** 列印用燈號文字（docs/02 §5.4：列印時改框線＋文字，省墨） */
export const PREP_BAND_WORD: Record<CoverageBand, string> = {
  BANKRUPT: "BANKRUPT",
  CRITICAL_1_BAN_RISK: "CRITICAL",
  THIN: "THIN",
  HEALTHY: "OK",
};

const PICK_KIND_WORD: Record<PickCardKind, string> = {
  HOLD: "Hold",
  UNLOCK: "Unlock",
  PLAY: "Play",
  BEST_CONDITIONAL: "Best Conditional",
};

const NONE = "None";

/** ISO → 本地時間 YYYY-MM-DD HH:mm */
export function formatLocalMinute(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    + ` ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function prepMatchupLine(data: PrepSheetData): string {
  const h = data.header;
  return `${h.blueTag} vs ${h.redTag} · Game ${h.gameNumber} · Score ${h.scoreState}`;
}

export function prepGeneratedLine(data: PrepSheetData): string {
  const h = data.header;
  return `Generated ${formatLocalMinute(h.generatedAt)} · Data: ${h.dataSource} · Formula ${h.formulaVersion}`;
}

/** Ban 掉 #1 後對手新增破產的功能數：≥2 DOUBLE BANKRUPTCY、=1 BANKRUPTCY、0 不寫 */
export function prepBankruptcyTag(data: PrepSheetData): string | null {
  const n = data.matrix.filter(
    (r) => r.redBand !== "BANKRUPT" && r.redAfterBanBand === "BANKRUPT",
  ).length;
  if (n >= 2) return "DOUBLE BANKRUPTCY";
  if (n === 1) return "BANKRUPTCY";
  return null;
}

/** ① `#1 Leona 81.26 (DOUBLE BANKRUPTCY) · #2 Zeri · #3 LeBlanc` */
export function prepBanPlanText(data: PrepSheetData): string {
  const tag = prepBankruptcyTag(data);
  const parts = data.banPlan.top.map((b, i) => {
    let s = `#${i + 1} ${b.name}`;
    if (i === 0) {
      s += ` ${fmt2(b.oppDebtBan)}`;
      if (tag !== null) s += ` (${tag})`;
    }
    if (b.pinned) s += " MUST BAN";
    return s;
  });
  return parts.length > 0 ? parts.join(" · ") : NONE;
}

/** ① Bait Watch；沒有就回 null（不顯示該行） */
export function prepBaitWatchText(data: PrepSheetData): string | null {
  const list = data.banPlan.baitWatch;
  if (list.length === 0) return null;
  return list
    .map((b) => `${b.name} → Counter ready: ${b.counterHint ?? COUNTER_HINT_FALLBACK}`)
    .join(" · ");
}

/** ② `Hwei (+23.11)` */
export function prepPlayNowText(data: PrepSheetData): string {
  const list = data.picks.playNow;
  if (list.length === 0) return NONE;
  return list.map((p) => `${p.name} (${signed2(p.netPickScore)})`).join(", ");
}

/** ② `Azir (Debt 71.17)` */
export function prepHoldText(data: PrepSheetData): string {
  const list = data.picks.hold;
  if (list.length === 0) return NONE;
  return list.map((p) => `${p.name} (Debt ${fmt2(p.draftDebt)})`).join(", ");
}

/** ② `Wukong, Jarvan IV, Xayah …`（只列前 3 個） */
export function prepConditionalText(data: PrepSheetData): string {
  const list = data.picks.conditional;
  if (list.length === 0) return NONE;
  const shown = list.slice(0, 3).map((p) => p.name).join(", ");
  return list.length > 3 ? `${shown} …` : shown;
}

/** ③ `Bastion (1.85) · Don't flex Aurora away` */
export function prepProtectText(data: PrepSheetData): string {
  const p = data.protect;
  const base = `${p.playerHandle} (${fmt2(p.rEff)})`;
  return p.flexChampionName === null ? base : `${base} · Don't flex ${p.flexChampionName} away`;
}

/** ⑤ `If 1:2 → Unlock Azir (+88.82)` / `If 2:2 → all debt = 0` */
export function prepFlipText(flip: PrepSheetData["flips"][number]): string {
  const head = `If ${flip.scoreState} →`;
  if (flip.allDebtZero) return `${head} all debt = 0`;
  if (flip.pick === null) return `${head} ${NONE}`;
  return `${head} ${PICK_KIND_WORD[flip.pick.kind]} ${flip.pick.name}`
    + ` (${signed2(flip.pick.netPickScore)})`;
}

/** ⑥ `Reveal Cost: Aurora · Draft Insurance: Poppy · Ban Bait: Lee Sin` */
export function prepOverridesText(data: PrepSheetData): string {
  if (data.overrides.length === 0) return NONE;
  return data.overrides.map((g) => `${g.label}: ${g.names.join(", ")}`).join(" · ");
}

/** ④ 儲存格：`3.75 OK`（數字 fmt2 ＋ 燈號文字） */
export function prepMatrixCell(value: number, band: CoverageBand): string {
  return `${fmt2(value)} ${PREP_BAND_WORD[band]}`;
}

function table(header: string[], rows: string[][]): string {
  const head = `| ${header.join(" | ")} |`;
  const sep = `| ${header.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${r.join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}

function section(title: string, body: string): string {
  return `### ${title}\n\n${body}`;
}

export function toPrepMarkdown(data: PrepSheetData): string {
  const h = data.header;

  const banRows: string[][] = [["Top Bans", prepBanPlanText(data)]];
  const bait = prepBaitWatchText(data);
  if (bait !== null) banRows.push(["Bait Watch", bait]);

  const matrixRows = data.matrix.map((r) => [
    r.label,
    prepMatrixCell(r.blue, r.blueBand),
    prepMatrixCell(r.red, r.redBand),
    prepMatrixCell(r.redAfterBan, r.redAfterBanBand),
  ]);

  const overrideRows = data.overrides.length > 0
    ? data.overrides.map((g) => [g.label, g.names.join(", ")])
    : [["Overrides", NONE]];

  const blocks = [
    `# ${PREP_TITLE}`,
    `${prepMatchupLine(data)} · ${prepGeneratedLine(data)}`,
    section("① Ban Plan", table(["Item", "Detail"], banRows)),
    section("② Our Picks", table(["Decision", "Champions"], [
      ["PLAY NOW", prepPlayNowText(data)],
      ["HOLD", prepHoldText(data)],
      ["CONDITIONAL", prepConditionalText(data)],
    ])),
    section("③ Protect", table(["Item", "Detail"], [["Protect", prepProtectText(data)]])),
    section("④ Function Matrix", table(
      ["Function", h.blueTag, h.redTag, `${h.redTag} after #1 ban`],
      matrixRows,
    )),
    section("⑤ Score-State Flips", table(["Score State", "Effect"],
      data.flips.map((f) => [f.scoreState, prepFlipText(f).replace(`If ${f.scoreState} → `, "")]),
    )),
    section("⑥ Coach Overrides", table(["Group", "Champions"], overrideRows)),
    section("⑦ Notes", table(["Notes", ""], [["", ""]])),
    PREP_DISCLAIMER,
  ];

  return `${blocks.join("\n\n")}\n`;
}
