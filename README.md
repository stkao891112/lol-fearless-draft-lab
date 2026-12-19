# Fearless Draft Lab

> **Every early pick borrows from Game 5. Draft Debt shows the bill before you pay it.**

**Fearless Draft Lab** 是給英雄聯盟職業教練團使用的「Fearless 賽制跨場次選角債務帳本」。它不預測下一場誰會贏，而是把「現在選掉這隻英雄，會讓 Game 5 少掉什麼」算成一張透明、可展開、可被教練覆寫的帳單。

| 項目 | 內容 |
|---|---|
| 參賽活動 | **Cloud9 x JetBrains: Sky's The Limit Hackathon** |
| 參賽組別 | **Category 2 — League of Legends Macro Scouting & Draft Management**（首獎 USD $6,000 + GDC 舊金山機酒通行證） |
| 加碼獎 | **Best AI-Powered Workflow Story（USD $1,000）** → 見 [`AI_SHOWCASE.md`](AI_SHOWCASE.md)（Block 09 撰寫） |
| 開發時數上限 | **20 Hours**（時數紀錄見 [`docs/04_20HR_SCHEDULE_AND_AI_WORKFLOW.md`](docs/04_20HR_SCHEDULE_AND_AI_WORKFLOW.md)） |
| 繳交死線 | **2027-01-13 03:00 (Asia/Taipei)** ＝ **Jan 12, 2027 11:00 AM PT**；內部目標 **2027-01-11 晚間完成提交** |
| 部署 | Vercel 純靜態託管（無後端、無登入、無資料庫） |
| 技術棧 | Vite 6 · React 19 · TypeScript (strict) · Tailwind CSS v4 · Zustand · Zod · Lucide React · Vitest · tsx + fzstd (CLI) |
| 開發工具 | JetBrains WebStorm + Junie（全程留存 Prompt／Diff 截圖作為 AI 工作流證據） |

---

## 30 秒電梯簡報（Elevator Pitch）

**English (for Devpost / video):**

> In Fearless Draft, every champion you lock in Game 1 is gone for the rest of the series. Most draft tools still answer a single-game question: *"what's the best next pick?"* Fearless Draft Lab answers the series question: *"what does this pick cost us in Game 5?"*
> We turn each champion into a **Draft Debt** score — a transparent formula built from player pool depth, team function coverage, and the current series score. Ban one champion and see the opponent's Engage and Frontline go bankrupt. Flip the score from 2:1 to 1:2 and watch "Hold Azir" turn into "Play Azir Now". No black-box win rate, every number expands into an evidence card, and the coach can override anything.

**中文重點：**

1. **我們不是單場勝率預測器。** 傳統 BP 工具回答「這一手選什麼勝率最高」；Fearless 賽制下真正的難題是「這一手會不會讓決勝局沒得選」。我們的核心輸出是 `Draft Debt`（選角債務）與 `Opponent Debt Inflicted`（對手被我們 Ban 掉後欠下的債），而不是一個假精確的 54.7% 勝率。
2. **與前屆 *Cloud9 Draft Assistant* 類作品徹底區隔：**
   - 前屆類作品：單場「下一選推薦」＋黑盒模型勝率。
   - 我們：**跨場次（BO5 全系列）資源帳本** ＋ **比分狀態權重（Score-State Risk）** ＋ **100% 公開公式** ＋ **4 區塊證據卡** ＋ **教練覆寫（Coach Override）**。
3. **場景可落地：** 賽前分配 BO5 英雄資源、場間 90 秒做出 Ban／保留／保護選手三個決定、賽後用後悔值（Counterfactual Regret）複盤。

---

## 文件導覽地圖

| # | 文件 | 用途 |
|---|---|---|
| 01 | [`docs/01_FEATURE_LIST_AND_SCOPE.md`](docs/01_FEATURE_LIST_AND_SCOPE.md) | 目標使用者、四大情境、差異化對照、P0／P1／P2 功能清單與砍線、Out-of-Scope、Devpost 評分對齊 |
| 02 | [`docs/02_PRODUCT_SPECIFICATION.md`](docs/02_PRODUCT_SPECIFICATION.md) | 技術棧、TypeScript／Zod Schema、全部數學公式與**黃金驗算表**、覆寫互斥矩陣、理由引擎模板、版面線框圖與防呆狀態 |
| 03 | [`docs/03_DEMO_DATASET_AND_VIDEO_SCRIPT.md`](docs/03_DEMO_DATASET_AND_VIDEO_SCRIPT.md) | 示範 BO5（Game 4 @ 2:1）完整資料集藍圖、3 分鐘英文 Demo 逐秒分鏡腳本、提交前驗收清單 |
| 04 | [`docs/04_20HR_SCHEDULE_AND_AI_WORKFLOW.md`](docs/04_20HR_SCHEDULE_AND_AI_WORKFLOW.md) | 10 個 2 小時 Sprint、日曆排程、多模型＋JetBrains 分工、`AI_SHOWCASE.md` 奪獎大綱 |

**開工順序建議：** 01（知道做什麼、不做什麼）→ 02 第 3 節（公式）→ 03 第 1 節（資料）→ 04（照 Block 01 開始）。

---

## 預定專案目錄結構

```text
fearless-draft-lab/
├─ README.md                       # 英文定稿於 Block 09（目前為繁中規劃版）
├─ AI_SHOWCASE.md                  # $1,000 加碼獎故事（Block 09）
├─ docs/                           # 本次 4 份規格書
│  └─ verify_golden_math.py        # 黃金測資獨立 Python 驗算腳本（docs/02 §3.8）
├─ data/
│  └─ raw/                         # GRID 原始 .jsonl/.zst（已被 .gitignore 攔截，永不提交）
├─ scripts/
│  ├─ ingest-grid.ts               # 離線：GRID raw → 聚合摘要 JSON（不可逆、不可重建原始資料）
│  └─ check-compliance.ts          # 掃描 repo：禁止 raw 檔、禁止逐事件欄位、禁止金鑰
├─ src/
│  ├─ engine/                      # 純函數計分引擎（零 React 依賴，100% Vitest 覆蓋）
│  │  ├─ constants.ts              # 權重表、閾值、TierWeight
│  │  ├─ shrinkage.ts              # 貝氏收縮
│  │  ├─ coverage.ts               # 8 大功能覆蓋、破產燈號、Blast Radius
│  │  ├─ matching.ts               # 二分圖最大匹配（Flex Contention）
│  │  ├─ priority.ts               # Champion Priority
│  │  ├─ debt.ts                   # DraftDebt / NetPickScore / Decision
│  │  ├─ ban.ts                    # OppDebtBan 排序、Ban Bait、Must Ban
│  │  ├─ bottleneck.ts             # Bottleneck Player
│  │  ├─ regret.ts                 # Counterfactual Regret（P1）
│  │  ├─ reasons.ts                # 決定論理由引擎（英文模板）
│  │  └─ __tests__/golden.test.ts  # 黃金測資（docs/02 §3.8）
│  ├─ data/
│  │  ├─ schema.ts                 # Zod Schema（單一真相來源，型別由 z.infer 推導）
│  │  └─ demo-bo5-game4.json       # 示範資料（docs/03 §1）
│  ├─ store/useDraftStore.ts       # Zustand + localStorage persist
│  ├─ components/                  # SeriesScoreboard, LockoutStrip, PoolColumn, BanBoard,
│  │                               # FunctionMatrix, EvidenceCard, OverridePopover,
│  │                               # WarRoom, PrepSheet, RegretDrawer, ChampionToken
│  ├─ App.tsx
│  └─ main.tsx
├─ index.html
├─ package.json
├─ tsconfig.json
├─ vite.config.ts
└─ vitest.config.ts
```

---

## 資料與 IP 合規聲明

### GRID Raw Data Non-Redistribution Policy

- 本專案使用 GRID 提供的官方賽事資料**僅於本機離線處理**。原始檔案（`.jsonl`／`.ndjson`／`.zst`，及 `data/raw/` 整個資料夾）**永不提交、永不上傳、永不部署**，由 `.gitignore` 第一道攔截，`scripts/check-compliance.ts` 第二道攔截（CI／提交前必跑）。
- 公開 repo 與 Vercel 站台只包含經 `scripts/ingest-grid.ts` 產生的**聚合摘要**（每位選手每隻英雄的 `w/n`、全賽區 Pick/Ban 率、功能標籤），無逐場事件、無時間軸、無法反推原始資料。
- 提交前必跑：`npm run precommit:check`（通過時印出 `✔ Compliance OK (N tracked files scanned)`，有違規則逐條列出 `✖ <rule>: <path>` 並以非 0 結束）。
- 離線匯入：`npm run ingest -- <data/raw/xxx.jsonl | .jsonl.zst | 資料夾> <output.json> --team-a <id> --team-b <id> [--since YYYY-MM-DD] [--format BO5|BO3]`。逐行格式目前為本專案假設格式（`scripts/lib/types.ts` 的 `RawGameLine`），接上實際 GRID 匯出時只需調整 `scripts/lib/ingest/parse.ts`。
- 公開 Demo 使用的 `src/data/demo-bo5-game4.json` 為**虛構隊伍與選手**（Summit Blue vs Apex Red），數值為示範用途設計，不代表任何真實隊伍或選手。

### Riot Games Legal Jibber Jabber（預留聲明，正式頁尾照登）

> Fearless Draft Lab isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

英雄名稱與 Data Dragon 頭像依 Riot 開發者政策使用；列印與離線模式改用自繪純 SVG 戰術徽章（Tactical Token），不重製 Riot 美術素材。

---

## 授權

程式碼預定採 MIT License（Block 09 補上 `LICENSE`）。資料聲明見上節。
