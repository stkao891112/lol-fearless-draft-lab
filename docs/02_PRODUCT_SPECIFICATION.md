# 02 · 產品規格書（工程 × UX）

> 文件狀態：v1.0（2026-12-16）｜主筆：Opus 5.5｜公式設計：Neon｜算術驗算與閾值校正：Carbon
> **本文件是實作的唯一依據。** 所有數值閾值、權重、模板字串都以本文件為準；改動時同步更新 §3.8 黃金驗算表與 `src/engine/__tests__/golden.test.ts`。
> 黃金數值已由獨立腳本（Python，全精度浮點）重算過一次，表中為四捨五入到小數點後 2 位。

---

## 1. 技術棧選型

| 層 | 選型 | 版本基準 | 選擇理由 |
|---|---|---|---|
| 建置 | **Vite 6** | `^6` | 秒級 HMR；純靜態輸出直接丟 Vercel |
| UI | **React 19** | `^19` | 生態最熟；`useSyncExternalStore` 與 Zustand 搭配穩定 |
| 語言 | **TypeScript (strict)** | `^5.6` | `strict: true`、`noUncheckedIndexedAccess: true`、`exactOptionalPropertyTypes: true` |
| 樣式 | **Tailwind CSS v4** | `^4`（`@tailwindcss/vite`） | 主題 token 寫在 `@theme`；`print:` variant 做列印版 |
| 狀態 | **Zustand** | `^5` | 加 `persist` middleware 存 `localStorage` |
| 驗證 | **Zod** | `^3.23` | Schema 單一真相來源，型別一律 `z.infer` 推導 |
| 圖示 | **Lucide React** | latest | 8 大功能標籤各配一個圖示 |
| 測試 | **Vitest** | `^2` | 引擎純函數單元測試＋黃金測資 |
| CLI | **tsx + fzstd** | latest | `scripts/*.ts` 直接執行；`fzstd` 純 JS 解 `.zst`，免原生相依 |
| 部署 | **Vercel** 純靜態 | — | `vite build` → `dist/`；無 Serverless Function |

**架構原則：**

1. `src/engine/` **不得 import React、Zustand、瀏覽器 API**。輸入資料＋比分＋覆寫 → 輸出評估結果，全部是純函數。
2. 全部計算在前端同步完成（資料量：雙方共 ≤ 60 筆選手-英雄紀錄），單次重算目標 < 5ms。
3. 計算一律用全精度浮點，只有顯示層四捨五入（分數 2 位、覆蓋值 2 位）。

---

## 2. 雙層資料架構與 Schema

### 2.1 雙層資料流

```text
[本機離線層]  data/raw/*.jsonl|*.zst (GRID 原始，永不提交)
       │  npx tsx scripts/ingest-grid.ts
       ▼
[公開摘要層]  src/data/*.json  (SeriesDataset，Zod 驗證，可提交、可部署)
       │  import / Import GRID Summary JSON（P1）
       ▼
[前端引擎]   evaluateSeries(dataset, scoreState, overrides) → EvaluatedSeries
```

### 2.2 Zod Schema 與 TypeScript 型別（`src/data/schema.ts`）

```ts
import { z } from "zod";

// ── 列舉 ────────────────────────────────────────────────
export const RoleSchema = z.enum(["TOP", "JGL", "MID", "BOT", "SUP"]);
export type Role = z.infer<typeof RoleSchema>;

export const FunctionTagSchema = z.enum([
  "ENGAGE", "FRONTLINE", "AP_DAMAGE", "AD_DAMAGE",
  "SCALING", "PEEL", "PICK", "LANE_PRESSURE",
]);
export type FunctionTag = z.infer<typeof FunctionTagSchema>;
// UI 顯示名：Engage, Frontline, AP Damage, AD Damage, Scaling, Peel, Pick, Lane Pressure

export const ProficiencyTierSchema = z.enum(["SIGNATURE", "COMFORT", "BACKUP"]);
export type ProficiencyTier = z.infer<typeof ProficiencyTierSchema>;
// UI 顯示名：Signature/Ace, Comfort, Backup

export const OverrideStatusSchema = z.enum(["MUST_BAN", "COMFORT", "BACKUP", "IGNORE"]); // 組 A：互斥
export type OverrideStatus = z.infer<typeof OverrideStatusSchema>;

export const TacticalTagSchema = z.enum(["REVEAL_COST", "BAN_BAIT", "DRAFT_INSURANCE"]); // 組 B：可複選
export type TacticalTag = z.infer<typeof TacticalTagSchema>;

export const SideSchema = z.enum(["BLUE", "RED"]); // BLUE = 我方（Our Team），RED = 對手
export type Side = z.infer<typeof SideSchema>;

export const ScoreStateSchema = z.enum(["0:0","1:0","0:1","2:0","1:1","0:2","2:1","1:2","2:2"]);
export type ScoreState = z.infer<typeof ScoreStateSchema>; // 永遠是「我方:對手」

export const SeriesFormatSchema = z.enum(["BO5", "BO3"]);

// ── 英雄靜態資料（全賽區 Meta） ──────────────────────────
export const ChampionMetaSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9]+$/),       // Data Dragon key，例如 "Leona", "JarvanIV", "KSante"
  name: z.string().min(1),                       // 顯示名，例如 "Jarvan IV", "K'Sante"
  pickRate: z.number().min(0).max(1),            // 全賽區（ingest 期間）出場率
  banRate: z.number().min(0).max(1),
  primaryTags: z.array(FunctionTagSchema).min(1).max(3),
  secondaryTags: z.array(FunctionTagSchema).max(3).default([]),
}).refine(c => c.primaryTags.every(t => !c.secondaryTags.includes(t)),
  { message: "primaryTags 與 secondaryTags 不可重疊" });
export type ChampionMeta = z.infer<typeof ChampionMetaSchema>;

// ── 選手英雄池項目 ───────────────────────────────────────
export const PlayerChampionPoolItemSchema = z.object({
  championId: z.string(),
  tier: ProficiencyTierSchema,
  wins: z.number().int().min(0),
  games: z.number().int().min(0),
  counterValue: z.number().min(0).max(1),        // 對對手剩餘池的康特價值（ingest 或分析師給定）
  defaultTacticalTags: z.array(TacticalTagSchema).default([]),
  counterHint: z.string().max(80).optional(), // Ban Bait 反制提示（例："Poppy"）
}).refine(p => p.wins <= p.games, { message: "wins 不可大於 games" });
export type PlayerChampionPoolItem = z.infer<typeof PlayerChampionPoolItemSchema>;

export const PlayerSchema = z.object({
  id: z.string(),
  handle: z.string(),                            // 例如 "Soren"
  role: RoleSchema,
  pool: z.array(PlayerChampionPoolItemSchema).min(1),
});
export type Player = z.infer<typeof PlayerSchema>;

export const TeamSchema = z.object({
  id: z.string(), name: z.string(), tag: z.string().max(4),
  side: SideSchema,
  players: z.array(PlayerSchema).length(5),
}).refine(t => new Set(t.players.map(p => p.role)).size === 5, { message: "五個位置必須各一人" });
export type Team = z.infer<typeof TeamSchema>;

// ── 已完成場次 ───────────────────────────────────────────
export const GameDraftRecordSchema = z.object({
  gameNumber: z.number().int().min(1).max(5),
  winner: SideSchema,
  bluePicks: z.array(z.string()).length(5),      // 依 TOP, JGL, MID, BOT, SUP 順序
  redPicks: z.array(z.string()).length(5),
  bans: z.array(z.string()).max(10).default([]), // 該場 Ban（Fearless 下不鎖死，僅記錄）
});
export type GameDraftRecord = z.infer<typeof GameDraftRecordSchema>;

// ── 整個資料集 ───────────────────────────────────────────
export const SeriesDatasetSchema = z.object({
  schemaVersion: z.literal(1),
  seriesId: z.string(),
  format: SeriesFormatSchema,
  source: z.enum(["DEMO_FICTIONAL", "GRID_SUMMARY"]),
  generatedAt: z.string().datetime(),
  ourTeam: TeamSchema,                           // 固定顯示於左側（藍）
  opponent: TeamSchema,                          // 固定顯示於右側（紅）
  champions: z.array(ChampionMetaSchema).min(1),
  completedGames: z.array(GameDraftRecordSchema).max(4),
  currentBans: z.array(z.string()).max(10).default([]), // 本場（Game N）已確定的 Ban
}).superRefine((d, ctx) => {
  const locked = d.completedGames.flatMap(g => [...g.bluePicks, ...g.redPicks]);
  if (new Set(locked).size !== locked.length)
    ctx.addIssue({ code: "custom", message: "Fearless 違規：已完成場次出現重複英雄" });
  const known = new Set(d.champions.map(c => c.id));
  for (const id of [...locked, ...d.currentBans,
    ...[d.ourTeam, d.opponent].flatMap(t => t.players.flatMap(p => p.pool.map(i => i.championId)))])
    if (!known.has(id)) ctx.addIssue({ code: "custom", message: `未知英雄 id：${id}` });
});
export type SeriesDataset = z.infer<typeof SeriesDatasetSchema>;

// ── 覆寫狀態（存 localStorage） ─────────────────────────
export const ChampionOverrideSchema = z.object({
  status: OverrideStatusSchema.nullable().default(null),
  tags: z.array(TacticalTagSchema).default([]),
  counterHint: z.string().max(80).optional(),
});
export type ChampionOverride = z.infer<typeof ChampionOverrideSchema>;
export type OverrideMap = Record<Side, Record<string /* championId */, ChampionOverride>>;
```

### 2.3 引擎輸出型別（`src/engine/types.ts`）

```ts
export type CoverageBand = "BANKRUPT" | "CRITICAL_1_BAN_RISK" | "THIN" | "HEALTHY";
export type Decision = "PLAY_NOW" | "HOLD_FOR_LATER" | "CONDITIONAL";

export interface PriorityBreakdown {
  M: number; Prof: number; L: number; Fit: number; P: number;
  flexBonus: number; scarcity: number; counterValue: number;
  vol: number | null; perf: number | null; shrunkWR: number | null;
  lowSample: boolean;            // 0 < n < 3
  playerId: string;              // P 取最大值的那位選手
}

export interface EvaluatedChampion {
  championId: string;
  side: Side;
  assignedPlayerId: string;      // TierWeight 最高者；同分取 games 多者；再同分依 TOP>JGL>MID>BOT>SUP
  effectiveTier: ProficiencyTier;
  priority: PriorityBreakdown;
  // 我方（BLUE）專用
  dPool?: number; dFunc?: number; dReveal?: number; dRaw?: number;
  draftDebt?: number; netPickScore?: number; decision?: Decision;
  // 對手（RED）專用
  oppDebtBan?: number; sBottle?: number; sFunc?: number;
  banRank?: number | null;       // 被 BAN_BAIT／IGNORE 排除時為 null
  blastRadius: FunctionTag[];    // 移除此英雄後新增破產的功能
  zeroComfortLeft: boolean;      // 移除後指派選手已無 SIGNATURE／COMFORT（§3.4；Block 02 補）
  flexContention: boolean;
  reasons?: { headline: string; evidence: EvidenceCard }; // Block 03 由 reasons.ts 填入
  activeOverride: ChampionOverride;
}

export interface EvidenceCard {
  formula: { label: string; value: number; weight?: number }[];     // ① 公式拆解
  pool: { playerHandle: string; rEffBefore: number; rEffAfter: number;
          remaining: { championId: string; tier: ProficiencyTier; wins: number; games: number; lowSample: boolean }[];
          zeroComfortLeft: boolean };                                // ② 選手英雄池衝擊
  coverage: { tag: FunctionTag; before: number; after: number;
              bandBefore: CoverageBand; bandAfter: CoverageBand }[]; // ③ 8 大功能覆蓋
  context: { scoreState: ScoreState; wNow: number; wFuture: number;
             overrides: string[]; ruleFired: string };               // ④ 比分與覆寫
}
```

---

## 3. 數學公式規格

### 3.0 共用定義

| 符號 | 定義 |
|---|---|
| $\text{TierWeight}$ | `SIGNATURE = 1.00`、`COMFORT = 0.75`、`BACKUP = 0.35`（套用 Coach Override 後的有效分層） |
| $\text{Avail}(T)$ | 隊伍 $T$ 剩餘可用英雄＝池中英雄 − 已完成場次鎖定的 30 隻 − 本場 `currentBans` −（我方）`IGNORE` |
| $R_{\text{eff}}(p)$ | 選手 $p$ 的有效剩餘舒適度 $= \sum_{c \in \text{Avail}(p)} \text{TierWeight}(c, p)$ |
| $n, w$ | 選手 $p$ 在英雄 $c$ 的樣本場數與勝場（ingest 期間的正式賽） |
| 指派選手 | 英雄 $c$ 在隊伍內 `TierWeight` 最高的選手；同分取 $n$ 較大者；再同分取位置順序 `TOP>JGL>MID>BOT>SUP` |
| $\text{clamp}_{[a,b]}(x)$ | $\max(a, \min(b, x))$ |

### 3.1 小樣本貝氏收縮（Empirical Bayes Shrinkage）

$$WR_{\text{shrunk}}(w, n) = \frac{w + 2.5}{n + 5}$$

- 等同於先驗 50% 勝率、先驗強度 5 場。
- 當 $0 < n < 3$ 時，UI 顯示 `Low Sample (n=…)` 灰色標籤；$n = 0$ 時顯示 `No Games`。
- 範例：3 戰 3 勝 → $(3+2.5)/8 = 0.6875$，而不是 100%。

### 3.2 Champion Priority $P(c, p) \in [0, 100]$

$$P = 0.40\,M + 0.30\,\text{Prof} + 0.20\,L + 0.10\,\text{Fit}$$

| 分量 | 公式 |
|---|---|
| **Meta 強度** $M$ | $100 \cdot \min\!\left(1, \dfrac{\text{PickRate} + \text{BanRate}}{0.85}\right)$ |
| **選手熟練度** $\text{Prof}$ | $n = 0$：無覆寫為 $0$；有 `COMFORT` 覆寫為基準 $75$。<br>$n \ge 1$：$\text{Vol}(n) = 100 \cdot \min\!\left(1, \dfrac{\ln(1+n)}{\ln 13}\right)$，$\text{Perf}(w,n) = 100 \cdot \text{clamp}_{[0,1]}\!\left(\dfrac{WR_{\text{shrunk}} - 0.35}{0.40}\right)$，$\text{Prof} = 0.55\,\text{Vol} + 0.45\,\text{Perf}$ |
| **系列賽槓桿** $L$ | $100 \cdot \text{clamp}_{[0,1]}(0.40\,\text{FlexBonus} + 0.40\,\text{Scarcity} + 0.20\,\text{CounterValue})$ |
| ├ FlexBonus | $\min\!\left(1, \dfrac{k - 1}{2}\right)$，$k$ = 隊內池中有此英雄的選手數（1 人 = 0、2 人 = 0.5、3 人 = 1） |
| ├ Scarcity | $1 - \min\!\left(1, \dfrac{R_{\text{eff}}(p) - \text{TierWeight}(c,p)}{3}\right)$（失去 $c$ 後選手池越薄越接近 1） |
| └ CounterValue | 資料欄位 `counterValue ∈ [0,1]` |
| **陣容契合** $\text{Fit}$ | $100 \cdot \dfrac{\lvert \text{Primary}(c) \cap \text{Needed}(T) \rvert}{\max(1, \lvert \text{Primary}(c) \rvert)}$，$\text{Needed}(T)$ = 目前覆蓋值 $< 3.0$ 的功能 |

- 跨位英雄對每位持有選手各算一次 $P$，**英雄層級的 $P$ 取最大值**，並記錄是哪位選手（`priority.playerId`）。

### 3.3 Score-State Risk：9 種 BO5 比分權重表

比分一律寫成「我方:對手」。$W_{\text{now}}$ = 這一場的重要性，$W_{\text{future}}$ = 為後面場次保留資源的重要性。

| 比分 | 場次 | 情境 | $W_{\text{now}}$ | $W_{\text{future}}$ |
|---|---|---|---|---|
| `0:0` | G1 | 開局，整個系列都還在 | 1.00 | 1.00 |
| `1:0` | G2 | 小幅領先，可以投資後面 | 0.95 | 1.05 |
| `0:1` | G2 | 小幅落後，稍微向當下傾斜 | 1.05 | 0.95 |
| `2:0` | G3 | 賽點在手，最能承擔「留牌」 | 0.85 | 1.10 |
| `1:1` | G3 | 平手，當下與未來大致平衡 | 1.05 | 0.90 |
| `0:2` | G3 | 背水一戰，輸了就結束 | 1.40 | 0.35 |
| **`2:1`** | **G4** | **Demo 預設**：賽點，輸了還有 G5 → 仍需為 G5 存資源 | **0.85** | **1.05** |
| **`1:2`** | **G4** | 背水一戰，G5 價值大幅下降 | **1.35** | **0.25** |
| **`2:2`** | **G5** | 決勝局，沒有未來，債務歸零 | **1.50** | **0.00** |

**BO3 映射（資料層 `format: "BO3"` 時）：** UI 只顯示 4 顆按鈕，內部直接複用 BO5 權重：

| BO3 比分 | 對應 BO5 權重列 |
|---|---|
| `0:0` | `1:1` |
| `1:0` | `2:1` |
| `0:1` | `1:2` |
| `1:1` | `2:2` |

`D_reveal` 歸零的比分（`0:2`、`1:2`、`2:2`）在 BO3 下以**映射後**的比分判斷。

### 3.4 8 大功能覆蓋、二分圖跨位防呆與 Single-Ban Blast Radius

**功能覆蓋值（主副分權）：**

$$\text{Cov}(T, g) = \sum_{c \in \text{Distinct}(\text{Avail}(T))} \text{TagWeight}(c, g) \cdot \max_{p \in T} \text{TierWeight}(c, p)$$

- $\text{TagWeight}$：`primaryTags` 含 $g$ → **1.0**；`secondaryTags` 含 $g$ → **0.5**；否則 0。
- **跨位防呆 ①（去重）：** 同一隻英雄出現在多位選手池中（如我方 `Aurora` 在 Top 與 Mid、`Poppy` 在 Top/Jg/Sup），**只計一次**，取最高 TierWeight。否則一隻 Poppy 會讓 Frontline 被重複算三次。

**燈號（半開區間，顯示到小數點後 2 位）：**

| 燈號 | 覆蓋值區間 | `D_func` 懲罰 | 顏色 |
|---|---|---|---|
| `BANKRUPT` | $< 1.0$ | 100 | 破產紅 `#DC2626` |
| `CRITICAL 1-BAN RISK` | $[1.0, 2.0)$（顯示為 1.0～1.9） | 65 | 警示橘 `#F97316` |
| `THIN` | $[2.0, 3.0)$（顯示為 2.0～2.9） | 25 | 琥珀黃 `#EAB308` |
| `HEALTHY` | $\ge 3.0$ | 0 | 健康綠 `#22C55E` |

**跨位防呆 ②（二分圖最大匹配，`src/engine/matching.ts`）：**

1. 建二分圖：左側 5 個位置，右側 $\text{Avail}(T)$ 中的英雄；當該位置選手持有此英雄且有效分層為 `SIGNATURE` 或 `COMFORT` 時連邊（`BACKUP` 不連邊，因為不是可靠選項）。
2. 以 Hopcroft–Karp（或 5×N 規模下的 Kuhn's DFS 即可）求最大匹配 $\text{MM}(T)$。
3. $\text{MM}(T) < 5$ → 顯示 `ROLE GAP: <未匹配位置>` 紅色徽章。
4. 對每隻出現在 ≥ 2 位選手池的英雄 $c$：若 $\text{MM}(T \setminus c) < \text{MM}(T)$ → 標記 `Flex Contention`（「這隻英雄同時撐著兩個位置，被 Ban 或被用掉會讓某路無人可靠」）。
5. Demo 資料下我方與對手 $\text{MM} = 5$、無 Flex Contention（作為「健康」基準）；測資另附一組人工案例（§3.8.6）。

**Single-Ban Blast Radius：**

$$\text{Blast}(c, T) = \{\, g \mid \text{Cov}(T, g) \ge 1.0 \ \wedge\ \text{Cov}(T \setminus c, g) < 1.0 \,\}$$

- $\lvert \text{Blast} \rvert = 1$ → 紅色徽章 `BANKRUPTCY: <Tag>`。
- $\lvert \text{Blast} \rvert \ge 2$ → 閃爍紅警 `<Tag> & <Tag> DOUBLE BANKRUPTCY`（Demo：Ban `Leona` → `Engage & Frontline DOUBLE BANKRUPTCY`）。
- 若被移除英雄的指派選手在移除後已無 `SIGNATURE`／`COMFORT` → 加註 `0 Comfort Left`。

**Bottleneck Player（木桶選手）：** 隊內 $R_{\text{eff}}$ 最小者；同分取 `SIGNATURE+COMFORT` 數量較少者；再同分依位置順序。我方的稱為 **Protect target**，對手的稱為 **Bottleneck Spotlight**。

### 3.5 我方選角債務 DraftDebt、淨選角分與決策燈號

**池債務：**

$$D_{\text{pool}}(c, p) = 100 \cdot \frac{\text{TierWeight}(c, p)}{\max(1, R_{\text{eff}}(p))}$$

$p$ 為指派選手。若英雄掛 `DRAFT_INSURANCE`：$D_{\text{pool}} = \min(100, D_{\text{pool}} + 20)$（「這是保險牌，用掉要多付保費」）。

**功能債務：** 選掉 $c$（G4 用掉 → G5 不能用）後，對 $c$ 的每個 `primaryTag` $g$ 取 $\text{Cov}(T \setminus c, g)$ 的懲罰值 $\pi_g$（100／65／25／0，見 §3.4）：

$$D_{\text{func}}(c) = 0.70 \cdot \max_g \pi_g + 0.30 \cdot \text{avg}_g\, \pi_g$$

**曝光債務：**

$$D_{\text{reveal}}(c, s) = \begin{cases} 25 & c \text{ 掛 } \texttt{REVEAL\_COST} \text{ 且 } s \notin \{0{:}2,\ 1{:}2,\ 2{:}2\} \\ 0 & \text{否則} \end{cases}$$

**合成：**

$$D_{\text{raw}}(c, s) = \min\left(100,\ 0.50\,D_{\text{pool}} + 0.50\,D_{\text{func}} + D_{\text{reveal}}\right)$$

$$\text{DraftDebt}(c, s) = \text{clamp}_{[0,100]}\left(W_{\text{future}}(s) \cdot D_{\text{raw}}(c, s)\right) \quad (\text{在 } 2{:}2 \text{ 嚴格為 } 0)$$

$$\text{NetPickScore}(c, s) = W_{\text{now}}(s) \cdot P(c) - \text{DraftDebt}(c, s)$$

**決策燈號（嚴格 if / else if / else，依序判定、互斥）：**

```ts
if (draftDebt >= 65 && wFuture >= 0.80)       decision = "HOLD_FOR_LATER"; // 琥珀金 #F59E0B
else if (netPickScore >= 20 && draftDebt < 55) decision = "PLAY_NOW";       // 翡翠綠 #10B981
else                                           decision = "CONDITIONAL";    // 戰術灰藍 #64748B
```

> **閾值校正紀錄（Carbon）：** `PLAY_NOW` 的 NetPickScore 門檻定為 **20**（不是 35）。在 `2:1` 時 $W_{\text{now}} = 0.85$ 壓低了所有英雄的當下價值，穩健備案 `Hwei` 的 NetPickScore 為 23.11；門檻若為 35，Demo 會出現「Hold Azir，但沒有任何綠燈替代」的死路。

### 3.6 對手債務 Ban 推薦分 OppDebtBan

$$\text{OppDebtBan}(c, s) = \min\left(100,\ \left(0.35\,P_{\text{opp}}(c) + 0.35\,S_{\text{bottle}}(c) + 0.30\,S_{\text{func}}(c)\right) \cdot \left(1 + 0.10\,W_{\text{future}}(s)\right)\right)$$

| 分量 | 定義 |
|---|---|
| $P_{\text{opp}}(c)$ | 以對手資料計算的 Champion Priority（§3.2，Fit 用對手的 Needed） |
| $S_{\text{bottle}}(c)$ | 對手指派選手的 $D_{\text{pool}}$（不加 Draft Insurance）：Ban 掉它會吃掉該選手多少比例的舒適池 |
| $S_{\text{func}}(c)$ | 對手的 $D_{\text{func}}(c)$：Ban 掉它後對手功能覆蓋的懲罰 |
| $(1 + 0.10\,W_{\text{future}})$ | 系列賽還長時，讓對手欠債更有價值（`2:2` 時乘數為 1.00） |

**Ban 推薦清單規則：**

1. 候選 = 對手 $\text{Avail}$ − `currentBans` − 掛 `BAN_BAIT` − 狀態 `IGNORE`。
2. 狀態 `MUST_BAN` 的英雄**釘選置頂**（多個時依 OppDebtBan 排序），分數照常顯示。
3. 其餘依 OppDebtBan 由高到低；同分取 $S_{\text{func}}$ 高者；再同分依英雄名稱字母序。
4. 被 `BAN_BAIT` 排除的英雄改列在 Ban 排行下方的 `Bait Watch` 列（顯示原本會是第幾名）。

### 3.7 Counterfactual Regret（P1）

比較兩個方案 A、B（同一比分 $s$）：

- **選用／保留方案：** $\text{Regret}(A \text{ vs } B) = \text{DraftDebt}(A, s) - \text{DraftDebt}(B, s)$；正值 = A 讓 G5 多付的帳。並排列出兩方案的選手 $R_{\text{eff}}$ after、8 大功能 $\text{Cov}$ after 與燈號差異。
- **Ban 方案：** $\text{Regret}(A \text{ vs } B) = \text{OppDebtBan}(B, s) - \text{OppDebtBan}(A, s)$；正值 = 選 A 少讓對手欠的債。並排列出對手功能覆蓋 after。

### 3.8 Worked Numerical Verification Table（黃金驗算表）

> 以下數值以 docs/03 §1 的 Demo 資料計算，Vitest 使用 `toBeCloseTo(expected, 2)`。

#### 3.8.1 基準覆蓋值（Game 4 開始、尚無本場 Ban）

| 功能 | 我方 SMB Cov | 燈號 | 對手 APX Cov | 燈號 | APX 移除 Leona 後 | 燈號 |
|---|---|---|---|---|---|---|
| Engage | 3.75 | HEALTHY | **1.625** | CRITICAL | **0.875** | **BANKRUPT** |
| Frontline | 2.375 | THIN | **1.125** | CRITICAL | **0.375** | **BANKRUPT** |
| AP Damage | 2.85 | THIN | 3.025 | HEALTHY | 3.025 | HEALTHY |
| AD Damage | 3.10 | HEALTHY | 3.10 | HEALTHY | 3.10 | HEALTHY |
| Scaling | 1.725 | CRITICAL | 2.625 | THIN | 2.625 | THIN |
| Peel | 3.50 | HEALTHY | 0.70 | BANKRUPT | 0.70 | BANKRUPT |
| Pick | 3.25 | HEALTHY | 2.70 | THIN | 2.70 | THIN |
| Lane Pressure | 2.725 | THIN | 3.80 | HEALTHY | 3.80 | HEALTHY |

$R_{\text{eff}}$：SMB — Bastion **1.85**（Protect target）、Kestrel 2.50、Soren 2.45、Vale 2.10、Halden 2.10；APX — Ironside 2.10、Corvid 1.70、Quill 2.10、Rook 2.10、Marrow **1.45**（Bottleneck Spotlight）。

#### 3.8.2 Champion Priority 拆解

| 英雄（選手） | $M$ | Vol | $WR_{\text{shrunk}}$ | Perf | Prof | FlexBonus | Scarcity | CV | $L$ | Fit | **$P$** |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Azir（Soren，11/14） | 82.35 | 100.00 | 0.7105 | 90.13 | 95.56 | 0 | 0.5167 | 0.65 | 33.67 | 100 | **78.34** |
| Hwei（Soren，6/8） | 64.71 | 85.66 | 0.6538 | 75.96 | 81.30 | 0 | 0.4333 | 0.70 | 31.33 | 50 | **61.54** |
| Leona（Marrow，7/9） | 70.59 | 89.77 | 0.6786 | 82.14 | 86.34 | 0 | 0.7667 | 0.60 | 42.67 | 100 | **72.67** |
| Lee Sin（Corvid，10/13） | 88.24 | 100.00 | 0.6944 | 86.11 | 93.75 | 0 | 0.7667 | 0.75 | 45.67 | 50 | **77.55** |

#### 3.8.3 Azir／Hwei 在 `2:1`、`1:2`、`2:2` 的債務與燈號翻轉

| 英雄 | $D_{\text{pool}}$ | $D_{\text{func}}$（拆解） | $D_{\text{reveal}}$ | $D_{\text{raw}}$ |
|---|---|---|---|---|
| Azir | 100×1.00/2.45 = **40.82** | Scaling 0.725→100、AP 1.85→65 ⇒ 0.7×100 + 0.3×82.5 = **94.75** | 0 | **67.78** |
| Hwei | 100×0.75/2.45 = **30.61** | AP 2.10→25、Pick 2.50→25 ⇒ **25.00** | 0 | **27.81** |

| 比分 | $W_{\text{now}}$ / $W_{\text{future}}$ | Azir DraftDebt | Azir NetPick | **Azir 燈號** | Hwei DraftDebt | Hwei NetPick | **Hwei 燈號** |
|---|---|---|---|---|---|---|---|
| `2:1` | 0.85 / 1.05 | **71.17** | −4.58 | **HOLD FOR LATER** | **29.20** | **23.11** | **PLAY NOW** |
| `1:2` | 1.35 / 0.25 | **16.95** | **88.82** | **PLAY NOW** | 6.95 | 76.13 | PLAY NOW |
| `2:2` | 1.50 / 0.00 | **0.00** | **117.51** | **PLAY NOW** | 0.00 | 92.31 | PLAY NOW |

完整 9 比分（供參數化測試）：

| 比分 | Azir Debt | Azir Net | Azir | Hwei Debt | Hwei Net | Hwei |
|---|---|---|---|---|---|---|
| `0:0` | 67.78 | 10.56 | HOLD | 27.81 | 33.73 | PLAY NOW |
| `1:0` | 71.17 | 3.25 | HOLD | 29.20 | 29.26 | PLAY NOW |
| `0:1` | 64.39 | 17.87 | CONDITIONAL | 26.42 | 38.20 | PLAY NOW |
| `2:0` | 74.56 | −7.97 | HOLD | 30.59 | 21.72 | PLAY NOW |
| `1:1` | 61.00 | 21.25 | CONDITIONAL | 25.03 | 39.59 | PLAY NOW |
| `0:2` | 23.72 | 85.96 | PLAY NOW | 9.73 | 76.42 | PLAY NOW |
| `2:1` | 71.17 | −4.58 | HOLD | 29.20 | 23.11 | PLAY NOW |
| `1:2` | 16.95 | 88.82 | PLAY NOW | 6.95 | 76.13 | PLAY NOW |
| `2:2` | 0.00 | 117.51 | PLAY NOW | 0.00 | 92.31 | PLAY NOW |

> 注意 `0:1` 與 `1:1` 的 Azir：Debt 低於 65 → 不觸發 HOLD；Net 在 `0:1` 低於 20、在 `1:1` 雖 ≥ 20 但 Debt ≥ 55 → 兩者都是 `CONDITIONAL`。這是刻意保留的「灰色地帶」。

#### 3.8.4 我方其他英雄在 `2:1`（Demo 主畫面）

| 英雄 | 指派選手 | $P$ | $D_{\text{pool}}$ | $D_{\text{func}}$ | $D_{\text{reveal}}$ | DraftDebt | NetPick | 燈號 |
|---|---|---|---|---|---|---|---|---|
| Hwei | Soren | 61.54 | 30.61 | 25.00 | 0 | 29.20 | 23.11 | PLAY NOW |
| Wukong | Kestrel | 59.60 | 40.00 | 25.00 | 0 | 34.125¹ | 16.54 | CONDITIONAL |
| Jarvan IV | Kestrel | 48.10 | 30.00 | 21.25 | 0 | 26.91 | 13.98 | CONDITIONAL |
| Xayah | Vale | 58.92 | 47.62 | 25.00 | 0 | 38.125¹ | 11.96 | CONDITIONAL |
| Thresh | Halden | 54.96 | 47.62 | 25.00 | 0 | 38.125¹ | 8.59 | CONDITIONAL |
| Draven | Vale | 31.68 | 16.67 | 25.00 | 0 | 21.875¹ | 5.05 | CONDITIONAL |
| Viktor | Soren | 44.21 | 14.29 | 59.00 | 0 | 38.475¹ | −0.90 | CONDITIONAL |
| Lucian | Vale | 55.23 | 35.71 | 59.00 | 0 | 49.725¹ | −2.78 | CONDITIONAL |
| Azir | Soren | 78.34 | 40.82 | 94.75 | 0 | 71.17 | −4.58 | **HOLD** |
| Nami | Halden | 52.02 | 35.71 | 59.00 | 0 | 49.725¹ | −5.51 | CONDITIONAL |
| Ornn | Bastion | 51.34 | 40.54 | 55.25 | 0 | 50.29 | −6.65 | CONDITIONAL |
| Aurora | Bastion | 62.25 | 40.54 | 25.00 | **25** | 60.66 | −7.74 | CONDITIONAL |
| Poppy | Kestrel | 57.66 | **50.00**（30+20 保費） | 59.00 | 0 | 57.225¹ | −8.22 | CONDITIONAL |

> ¹ 精確值剛好落在 `.xx5`（例：Wukong $1.05 \times 32.5 = 34.125$），兩位小數四捨五入會撞上 `toBeCloseTo(x, 2)` 的容差邊界（浮點誤差）。黃金表與測試一律寫 3 位精確值。（Block 02 校正，Opus 5.5）

#### 3.8.5 Ban 排行（對手，`2:1`，乘數 1.105）

| 排名 | 英雄 | $P_{\text{opp}}$ | $S_{\text{bottle}}$ | $S_{\text{func}}$ | **OppDebtBan** | 備註 |
|---|---|---|---|---|---|---|
| **#1** | **Leona** | 72.67 | 51.72 | 100.00 | **81.26** | `Engage & Frontline DOUBLE BANKRUPTCY`＋Marrow `0 Comfort Left` |
| — | Lee Sin | 77.55 | 58.82 | 59.00 | 72.30 | **`BAN_BAIT` → 移出清單**，列於 Bait Watch（原 #2） |
| #2 | Zeri | 65.67 | 47.62 | 59.00 | 63.37 | |
| #3 | LeBlanc | 63.51 | 47.62 | 59.00 | 62.54 | |
| #4 | Lulu | 48.55 | 24.14 | 100.00 | 61.26 | Peel 已破產，Ban 它是「補刀」 |
| #5 | Gwen | 53.22 | 35.71 | 59.00 | 53.96 | |
| #6 | Karma | 37.46 | 24.14 | 85.00 | 52.00 | |
| #7 | Jayce | 57.12 | 47.62 | 25.00 | 48.79 | |
| #8 | Sylas | 55.14 | 35.71 | 25.00 | 43.43 | |
| #9 | Caitlyn | 47.42 | 35.71 | 21.25 | 39.20 | |
| #10 | Nidalee | 45.64 | 20.59 | 21.25 | 32.66 | |
| #11 | Camille | 41.18 | 16.67 | 25.00 | 30.66 | Low Sample (n=2) |
| #12 | Graves | 36.01 | 20.59 | 25.00 | 30.18 | |
| #13 | Smolder | 38.63 | 16.67 | 25.00 | 29.67 | Low Sample (n=2) |
| #14 | Cassiopeia | 31.47 | 16.67 | 25.00 | 26.91 | Low Sample (n=2) |

Leona 驗算：$(0.35 \times 72.67 + 0.35 \times 51.72 + 0.30 \times 100) \times 1.105 = 73.54 \times 1.105 = 81.26$。
Leona 跨比分：`2:1` **81.26**、`1:2` **75.38**、`2:2` **73.54**（三種比分都穩居 #1）。
Lee Sin 跨比分：`2:1` 72.30、`1:2` 67.07、`2:2` 65.43。

#### 3.8.6 Counterfactual Regret 黃金值（`2:1`）

| 項目 | 方案 A：G4 選 Azir | 方案 B：G4 選 Hwei | 差額 |
|---|---|---|---|
| DraftDebt | 71.17 | 29.20 | **Regret = 41.98** |
| Soren $R_{\text{eff}}$ after | 1.45 | 1.70 | −0.25 |
| Scaling after | 0.725 BANKRUPT | 1.35 CRITICAL | A 多一個破產 |
| AP Damage after | 1.85 CRITICAL | 2.10 THIN | |
| Pick after | 3.25 HEALTHY | 2.50 THIN | B 的代價 |
| Lane Pressure after | 2.225 THIN | 2.725 THIN | |

Ban 方案（`2:1`）：A = Ban Leona（81.26）、B = Ban Lee Sin（72.30）→ Regret(B vs A) = **8.96**；Ban Lee Sin 後 APX Engage 1.125（CRITICAL，不破產）、Pick 1.70（CRITICAL）。

**二分圖人工測資（非 Demo 資料，寫在 `matching.test.ts`）：** 隊伍中 TOP 與 MID 唯一的 `COMFORT` 以上英雄都是同一隻 `X`，其他位置正常 → $\text{MM} = 4$、`ROLE GAP` 顯示一個位置、`X` 的 `flexContention = true`。

---

## 4. Coach Override 與決定論理由引擎

### 4.1 覆寫優先級互斥矩陣

**組 A（`status`，互斥，四選一或 null）：**

| 狀態 | 可用於 | 對引擎的效果 | 與其他設定的關係 |
|---|---|---|---|
| `MUST_BAN` | 只限對手（RED） | Ban 清單釘選置頂；War Room 卡 1 必選它 | 設定時自動移除該英雄的 `BAN_BAIT` |
| `COMFORT` | 雙方 | 有效分層改為 `COMFORT`（0.75）；$n = 0$ 時 Prof = 75 | 影響 $R_{\text{eff}}$、覆蓋值、$P$ |
| `BACKUP` | 雙方 | 有效分層改為 `BACKUP`（0.35） | 同上 |
| `IGNORE` | 雙方 | 我方：移出 $R_{\text{eff}}$、覆蓋、推薦清單（「我們不會用」）。對手：只移出 Ban 清單（我們無法控制對手池，覆蓋照算） | — |

**組 B（`tags`，可複選）：**

| 標籤 | 可用於 | 效果 | 互斥 |
|---|---|---|---|
| `REVEAL_COST` | 只限我方 | $D_{\text{reveal}} = 25$（非 `0:2`/`1:2`/`2:2`） | — |
| `BAN_BAIT` | 只限對手 | 移出 Ban 清單，改列 `Bait Watch` | 與 `MUST_BAN` 互斥（後設定者勝出，並跳出 toast：`Ban Bait cleared Must Ban`） |
| `DRAFT_INSURANCE` | 只限我方 | $D_{\text{pool}} + 20$（上限 100） | — |

- 覆寫以「陣營＋英雄」為 key（`OverrideMap[side][championId]`），跨位英雄的分層覆寫同時套用到該陣營所有持有者。
- 跨位英雄預設標籤初始化：載入資料時，將同陣營所有持有該 championId 之選手池項目的 defaultTacticalTags 取聯集（union），且若有 counterHint 取第一個非空值，寫入初始覆寫狀態；後續引擎一律自 OverrideMap[side][championId] 單一來源讀取 REVEAL_COST、DRAFT_INSURANCE、BAN_BAIT 與 counterHint。
- 資料內的 `defaultTacticalTags` 是初始值；`Reset Demo` 會清空 `localStorage` 並還原成資料預設。
- UI 在不允許的陣營上**不顯示**該選項（例如對手英雄不出現 `Reveal Cost`），避免無效狀態。

### 4.2 決定論理由引擎（`src/engine/reasons.ts`）

一句話結論（headline）英文模板，`{}` 為變數插槽；數字一律 2 位小數、覆蓋值 2 位、$R_{\text{eff}}$ 2 位：

| 情境 | 模板 |
|---|---|
| 我方 `HOLD_FOR_LATER` | `Hold {champion}: picking it now costs {draftDebt} Draft Debt — {player} drops to {rEffAfter} comfort and {worstTag} goes {worstBand} for Game 5.` |
| 我方 `PLAY_NOW`，且分層為 `SIGNATURE`、在基準比分 `0:0` 下為 `HOLD_FOR_LATER`（純函數可判定的「翻轉」） | `Unlock {champion}: at {score}, Game 5 debt is only {draftDebt}. Play your ace now (+{netPickScore} net).` |
| 我方 `PLAY_NOW` | `Play {champion} now: +{netPickScore} net at {score}, and {player} keeps {rEffAfter} comfort for Game 5.` |
| 我方 `CONDITIONAL` | `{champion} is conditional: {netPickScore} net at {score}. Pick it only into a favorable matchup.` |
| Ban（Blast ≥ 2） | `Ban {champion}: {oppPlayer} has 0 Comfort left and {oppTeam} goes bankrupt on {tagA} & {tagB}.` |
| Ban（Blast = 1） | `Ban {champion}: {oppTeam} loses its last reliable {tagA}.` |
| Ban（一般） | `Ban {champion}: inflicts {oppDebtBan} Opponent Debt; {oppPlayer} drops to {rEffAfter} comfort.` |
| Bait Watch | `{champion} is flagged as Ban Bait — let them pick it. Counter ready: {counterHint}.`（`counterHint` 未填時 fallback 為 `keep your counter-pick ready`；Demo 資料填 `Poppy`） |
| Protect | `Protect {player}: thinnest pool on our side ({rEff} comfort left). Don't flex {flexChampion} away from {player}.`（無跨位英雄時改為 `Don't spend {bestChampion} before Game 5.`）。Block 03 校正：句尾由 `them` 改為 `{player}`，對齊 §5.3 線框；Blast ≥ 2 但選手未歸零時改用 `Ban {champion}: {oppTeam} goes bankrupt on {tagA} & {tagB}.` |
| 後綴：小樣本 | ` (Low Sample, n={n})` |
| 後綴：Flex Contention | ` ⚠ Flex Contention: {champion} anchors {roleA} and {roleB}.` |

**展開證據卡 4 區塊（`EvidenceCard`）：**

| 區塊 | 標題（UI 英文） | 內容 |
|---|---|---|
| ① | `Formula Breakdown` | $M$／Prof／$L$／Fit 四橫條＋權重；我方再列 $D_{\text{pool}}$／$D_{\text{func}}$／$D_{\text{reveal}}$／DraftDebt／NetPick；對手列 $P_{\text{opp}}$／$S_{\text{bottle}}$／$S_{\text{func}}$／乘數 |
| ② | `Pool Impact` | 指派選手剩餘池（分層徽章＋`w/n`＋Low Sample），$R_{\text{eff}}$ before → after，`0 Comfort Left` 警示 |
| ③ | `Function Coverage` | 此英雄相關功能的 before → after 數值與燈號，Blast Radius 標紅 |
| ④ | `Score State & Overrides` | 目前比分、$W_{\text{now}}$／$W_{\text{future}}$、啟用中的覆寫、觸發的判定規則（例：`Rule 1: Debt ≥ 65 and W_future ≥ 0.80 → HOLD`） |

---

## 5. 版面配置、色彩系統與防呆狀態

### 5.1 色彩系統（深色戰術主題；列印版另見 §5.4）

| Token | 值 | 用途 |
|---|---|---|
| `--bg` | `#0B1020` | 頁面底色 |
| `--panel` | `#121A2E` | 卡片／欄位底色 |
| `--line` | `#24304D` | 分隔線 |
| `--text` / `--muted` | `#E6ECF7` / `#8B97B3` | 主文字／次文字 |
| `--blue-side` | `#3B82F6` | 我方（左欄）強調 |
| `--red-side` | `#EF4444` | 對手（右欄）強調 |
| `--play` | `#10B981` | `PLAY NOW` 翡翠綠 |
| `--hold` | `#F59E0B` | `HOLD FOR LATER` 琥珀金 |
| `--cond` | `#64748B` | `CONDITIONAL` 戰術灰藍 |
| `--bankrupt` / `--critical` / `--thin` / `--healthy` | `#DC2626` / `#F97316` / `#EAB308` / `#22C55E` | 功能覆蓋燈號 |
| 分層色環 | SIGNATURE `#A78BFA`、COMFORT `#38BDF8`、BACKUP `#64748B` | 英雄頭像外框／SVG 徽章 |

燈號一律「顏色＋文字＋圖示」三重編碼（色盲友善），不只靠顏色。字體：`Inter`（數字用 `tabular-nums`）。

### 5.2 主戰情室（Main Board）ASCII 線框圖

```text
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ FEARLESS DRAFT LAB   SMB 2 : 1 APX  · Game 4 · BO5    [Main Board|90s War Room|Prep]│
│ Score: [0:0][1:0][0:1][2:0][1:1][0:2][●2:1][1:2][2:2]            [Import] [Reset Demo]│
│ LOCKED (30): G1 ▢▢▢▢▢|▢▢▢▢▢  G2 ▢▢▢▢▢|▢▢▢▢▢  G3 ▢▢▢▢▢|▢▢▢▢▢   (藍框=SMB 紅框=APX)     │
├────────────────────────┬────────────────────────────────────┬────────────────────────┤
│ OUR TEAM · SUMMIT BLUE │        TACTICAL CORE               │ OPPONENT · APEX RED    │
│ ◆ PROTECT: Bastion 1.85│ BAN RECOMMENDATIONS                │ ◆ BOTTLENECK: Marrow   │
│ TOP Bastion   R 1.85   │ #1 Leona   81.26 ███████ DOUBLE BK │ TOP Ironside  R 2.10   │
│  [Aurora C][Ornn C]    │ #2 Zeri    63.37 █████             │  [Jayce S][Gwen C]…    │
│  [Poppy B]             │ #3 LeBlanc 62.54 █████             │ JGL Corvid    R 1.70   │
│ JGL Kestrel   R 2.50   │ Bait Watch: Lee Sin (was #2)       │  [Lee Sin S ⚑BAIT]…    │
│ MID Soren     R 2.45   │ ───────────────────────────────    │ MID Quill     R 2.10   │
│  [Azir S ⏸HOLD 71.17]  │ FUNCTION MATRIX     SMB  |  APX    │ BOT Rook      R 2.10   │
│  [Hwei C ▶PLAY 23.11]  │ Engage        3.75 ■■■ | ■ 1.63 ! │ SUP Marrow    R 1.45   │
│  [Viktor B][Aurora B]  │ Frontline     2.38 ■■  | ■ 1.13 ! │  [Leona C][Lulu B]     │
│ BOT Vale      R 2.10   │ …(8 rows, before/after on hover)   │  [Karma B]             │
│ SUP Halden    R 2.10   │ ───────────────────────────────    │                        │
│ HOLD LIST: Azir        │ [⇄ Compare A/B (Regret)]  ← 抽屜    │                        │
└────────────────────────┴────────────────────────────────────┴────────────────────────┘
  點任何英雄卡 → 右側滑出 Evidence Card；右鍵／長按 → Coach Override Popover
```

**互動規格：**

| 元件 | 互動 | 結果 |
|---|---|---|
| 比分按鈕 | 點擊 | 全部重算；變動燈號的卡片閃一次（200ms，`prefers-reduced-motion` 時不閃） |
| 英雄卡 | 點擊 | 打開 Evidence Card 側欄（`Esc` 關閉） |
| 英雄卡 | 右鍵／長按 500ms／卡片上的 `⋯` 按鈕 | 開 Override Popover：上排組 A 單選（含 `Clear`），下排組 B 勾選 |
| Ban 排行列 | 滑過 | 中欄功能矩陣預覽「Ban 掉後」的 APX 數值 |
| `Reset Demo` | 點擊 → 確認框 | 清空 `localStorage`，回到 `2:1` 預設 |
| 鍵盤 | `1`–`9` | 切換 9 種比分；`W` War Room、`P` Prep Sheet、`M` Main Board |

### 5.3 90-Second War Room

```text
┌──────────────────────────────────────────────────────────────────────┐
│  90-SECOND WAR ROOM · SMB 2:1 APX · Game 4          ⏱ 01:30  [▶][↺] │
├──────────────────────┬───────────────────────┬───────────────────────┤
│ 1. BAN THIS          │ 2. HOLD / UNLOCK THIS │ 3. PROTECT THIS PLAYER│
│                      │                       │                       │
│   LEONA              │   HOLD  AZIR          │   BASTION (TOP)       │
│   81.26              │   Debt 71.17          │   1.85 comfort left   │
│ Engage & Frontline   │   Play instead: HWEI  │   Don't flex Aurora   │
│ DOUBLE BANKRUPTCY    │   (+23.11 net)        │   away from Bastion.  │
│ Marrow: 0 Comfort    │                       │                       │
└──────────────────────┴───────────────────────┴───────────────────────┘
```

| 卡片 | 選取邏輯 |
|---|---|
| `1. BAN THIS` | Ban 清單第 1 名（`MUST_BAN` 優先） |
| `2. HOLD / UNLOCK THIS` | 有 `HOLD_FOR_LATER` → 顯示 DraftDebt 最高者為 `HOLD`，並附 `Play instead:` NetPickScore 最高的 `PLAY_NOW`；無 HOLD → 顯示 NetPickScore 最高的 `PLAY_NOW`，若其為 `SIGNATURE` **且**同資料同覆寫在 `0:0` 為 `HOLD_FOR_LATER`（即 headline 採翻轉 Unlock 模板）標題為 `UNLOCK`，否則為 `PLAY`（2026-12-19 使用者裁定：標題與 headline 一致）。若無任何 PLAY_NOW 候選（全為 CONDITIONAL），則 fallback 取 NetPickScore 最高的 CONDITIONAL 英雄並標註 (Best Conditional)；若全數被 IGNORE 則顯示 No active pick candidates。 |
| `3. PROTECT THIS PLAYER` | 我方 Bottleneck Player；理由用 Protect 模板 |

- 計時器：預設 90 秒，`Space` 開始／暫停、`R` 重置；剩 30 秒變琥珀、剩 10 秒變紅並每秒脈動；歸零顯示 `TIME — LOCK YOUR DECISION`，不自動做任何事。
- 投影規格：卡片標題 ≥ 28px、英雄名 ≥ 56px、1280×720 下不捲動。
- 比分切換器在 War Room 頂部縮成一列小按鈕，切到 `1:2` 時卡 2 變成 `UNLOCK AZIR · Debt 16.95 · +88.82 net`。

### 5.4 Coach Prep Sheet（單頁列印）

```text
FEARLESS DRAFT LAB — COACH PREP SHEET           SMB vs APX · Game 4 · Score 2:1
Generated 2027-01-xx 14:05 · Data: DEMO_FICTIONAL · Formula v1
──────────────────────────────────────────────────────────────────────────────
① BAN PLAN          #1 Leona 81.26 (DOUBLE BANKRUPTCY) · #2 Zeri · #3 LeBlanc
                     Bait Watch: Lee Sin → Counter ready: Poppy
② OUR PICKS          PLAY NOW: Hwei (+23.11) │ HOLD: Azir (Debt 71.17)
                     CONDITIONAL: Wukong, Jarvan IV, Xayah …
③ PROTECT            Bastion (1.85) · Don't flex Aurora away
④ FUNCTION MATRIX    8 rows × (SMB | APX | APX after #1 ban)
⑤ SCORE-STATE FLIPS  If 1:2 → Unlock Azir (+88.82) · If 2:2 → all debt = 0
⑥ COACH OVERRIDES    Reveal Cost: Aurora · Draft Insurance: Poppy · Ban Bait: Lee Sin
⑦ NOTES  ____________________________________________________________
Fearless Draft Lab isn't endorsed by Riot Games …（一行縮小版聲明）
```

- `@media print`：白底黑字、燈號改用框線＋文字（省墨）；`@page { size: auto; margin: 12mm; }`，內容寬度以 Letter（較窄）設計，確保 A4 與 Letter 都是 **1 頁**；隱藏導覽列、按鈕、計時器。
- 頭像在列印時一律改 SVG Tactical Token。
- `Copy Markdown`：同內容輸出為 Markdown 表格，`navigator.clipboard.writeText`；失敗時改開一個可全選的 `<textarea>` 對話框。

### 5.5 狀態流（Mermaid）

```mermaid
stateDiagram-v2
    [*] --> Boot
    Boot --> LoadPersisted: localStorage 有資料
    Boot --> LoadDemo: 無資料
    LoadPersisted --> Validate
    LoadDemo --> Validate
    Validate --> MainBoard: Zod OK
    Validate --> ErrorFallback: Zod 失敗
    ErrorFallback --> LoadDemo: 點 Reset Demo
    MainBoard --> MainBoard: 切比分 / 覆寫 → evaluateSeries()
    MainBoard --> WarRoom: W
    MainBoard --> PrepSheet: P
    WarRoom --> MainBoard: M / Esc
    PrepSheet --> MainBoard: M / Esc
    MainBoard --> ImportDialog: Import (P1)
    ImportDialog --> Validate: 檔案 safeParse OK
    ImportDialog --> MainBoard: 失敗 → 顯示錯誤、保留原資料
```

### 5.6 異常與防呆顯示規範

| 狀況 | 顯示 |
|---|---|
| 無資料（理論上不會發生，預設載 Demo） | 中央空狀態：`No series loaded.` ＋ `[Load Demo Series]` 按鈕 |
| 匯入 JSON 失敗 | 紅框對話框：`Import failed — {count} issues. Your current data was kept.`，列出前 5 個 `path: message`，`[Copy errors]` |
| `localStorage` 內容損毀 | 自動忽略並載 Demo，右下 toast：`Saved state was invalid and has been reset.` |
| 選手 `0 Comfort Left` | 選手列紅框＋徽章 `0 COMFORT LEFT`；War Room 卡 3 優先顯示此選手 |
| 小樣本 $0 < n < 3$ | 卡片右上灰標 `Low Sample (n=2)`；證據卡 ② 顯示收縮前後勝率 |
| $n = 0$ | 灰標 `No Games`；Prof = 0（除非 `COMFORT` 覆寫，標示 `Coach Comfort (base 75)`） |
| `ROLE GAP` | 該欄頂部紅條：`ROLE GAP: MID has no reliable champion left.` |
| Data Dragon 載入失敗 | 無聲改用 SVG Tactical Token，不跳錯 |
| 所有 Ban 候選都被排除 | Ban 區：`No ban candidates — every option is Ignored or flagged as Bait.` |

---

## 6. 離線腳本規格

### 6.1 `scripts/ingest-grid.ts`

```text
用法：npx tsx scripts/ingest-grid.ts <input: .jsonl | .jsonl.zst | 資料夾> <output.json>
       [--team-a <GRID team id>] [--team-b <GRID team id>] [--since 2026-06-01]
```

1. 逐行串流讀取（`.zst` 以 `fzstd` 解壓）；不把整檔載入記憶體。
2. 只抽取：每場的選手-英雄-勝負、Pick/Ban 事件計數。**丟棄**時間戳、座標、經濟、逐事件序列。
3. 聚合輸出：每位選手每隻英雄 `wins/games`；全期間每隻英雄 `pickRate/banRate`；`tier` 依規則初判（`games ≥ 8 且 WR_shrunk ≥ 0.60` → SIGNATURE；`games ≥ 3` → COMFORT；其餘 BACKUP），分析師可再手改。
   （Demo 資料的 `tier` 為分析師手動指定，不套用此規則，例如 Leona 7/9 仍設為 COMFORT。）
4. 功能標籤與 `counterValue` 來自手動維護的 `src/data/champion-tags.json`（非 GRID 資料）。
5. 輸出前用 `SeriesDatasetSchema.parse` 驗證；失敗以非 0 結束並印出錯誤路徑。
6. 輸出檔頭寫入 `"source": "GRID_SUMMARY"`。

### 6.2 `scripts/check-compliance.ts`

`git ls-files` 取得所有追蹤檔，任一條件成立即 `process.exit(1)`：

| 檢查 | 規則 |
|---|---|
| 禁止副檔名 | `.jsonl`、`.ndjson`、`.zst` |
| 禁止路徑 | `data/raw/` 底下任何檔案 |
| 檔案大小 | `src/data/` 下單檔 > 512 KB |
| 逐事件特徵 | `src/data/*.json` 內出現鍵名 `events`、`sequenceNumber`、`occurredAt`、`seriesState`、`position` |
| 金鑰 | 任何檔案符合 `/x-api-key|GRID_API_KEY\s*=\s*\S+/i`（`.env.example` 的空值除外） |
| `.gitignore` 完整性 | 必須包含 `data/raw/`、`*.zst`、`*.jsonl`、`*.ndjson` 四行 |

輸出：`✔ Compliance OK (N tracked files scanned)` 或逐條 `✖ <rule>: <path>`。在 `package.json` 設 `"precommit:check": "tsx scripts/check-compliance.ts"`，並寫入 README 提交前步驟。

---

## 7. Zustand Store 介面（`src/store/useDraftStore.ts`）

```ts
interface DraftState {
  dataset: SeriesDataset;
  scoreState: ScoreState;            // 預設 "2:1"
  overrides: OverrideMap;
  view: "MAIN" | "WAR_ROOM" | "PREP";
  selectedChampion: { side: Side; championId: string } | null;
  compare: { a: string | null; b: string | null; kind: "PICK" | "BAN" };
  // actions
  setScore(s: ScoreState): void;
  setStatus(side: Side, championId: string, status: OverrideStatus | null): void; // 處理 MUST_BAN ↔ BAN_BAIT 互斥
  toggleTag(side: Side, championId: string, tag: TacticalTag): void;
  importDataset(json: unknown): { ok: true } | { ok: false; issues: string[] };
  resetDemo(): void;
}
// persist key: "fdl:v1"；只持久化 scoreState、overrides、view、dataset（若為匯入資料）
// 衍生資料 evaluateSeries(...) 以 selector + useMemo 計算，不存進 store
```
