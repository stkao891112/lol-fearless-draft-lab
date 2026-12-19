[English](README.md) | **繁體中文**

# Fearless Draft Lab

> **Every early pick borrows from Game 5. Draft Debt shows the bill before you pay it.**

專為《英雄聯盟》職業教練團設計的「Fearless 賽制跨場次選角債務帳本」——參賽作品：**Cloud9 x JetBrains: Sky's The Limit Hackathon**（**Category 2 — League of Legends Macro Scouting & Draft Management** 暨 **Best AI-Powered Workflow Story**）。

- **Live demo：** https://lol-fearless-draft-lab.vercel.app/
- **Demo video：** _coming soon_
- **AI Showcase：** [`AI_SHOWCASE.md`](AI_SHOWCASE.md)

---

## 電梯簡報（Elevator Pitch）

在 Fearless Draft 賽制下，你在 Game 1 鎖下的每一隻英雄，在整個系列賽剩餘場次都不能再選。多數 BP 工具仍在回答單場問題：*「下一手選誰最好？」* **Fearless Draft Lab** 回答的則是系列賽問題：*「這一手選下去，會讓我們在 Game 5 付出什麼代價？」*

我們把每隻英雄量化為 **Draft Debt** 分數——一套由選手英雄池深度、團隊功能覆蓋度與當前系列賽比分構成的透明公式。Ban 掉一隻關鍵英雄，就能看見對手的 Engage 與 Frontline 直接破產；把比分從 `2:1` 切換到 `1:2`，就能看見 *「Hold Azir」* 翻轉為 *「Unlock Azir：現在就打出王牌」*。沒有黑盒勝率預測，每個數字都能展開成證據卡，且教練可以覆寫任何設定。

---

## 核心功能（Features）

- **Series Scoreboard & Fearless Lockout Strip** — 支援全部 9 種 BO5 比分狀態切換（`0:0` 至 `2:2`，並支援 BO3 比分映射）與已完成場次的 Fearless 鎖角檢視。預設載入虛構 BO5 示範情境（**Summit Blue vs Apex Red**，Game 4 @ `2:1`）。
- **Player Pool Columns** — 左右並排顯示雙方五路剩餘英雄池（`Signature/Ace`、`Comfort`、`Backup`），含經驗貝氏收縮小樣本標籤與木桶選手（Bottleneck Player）標示（跨路搖擺爭用 Flex Contention 已計入分數，並在證據卡中說明）。
- **Ban Board** — 依 **Opponent Debt** 排序敵方目標 Ban 位，標示單 Ban 破產半徑與雙重破產警示，置頂釘選 `Must Ban` 目標，並將 `Ban Bait` 誘餌獨立列於 Bait Watch 列。
- **Function Coverage Matrix** — 追蹤 8 大團隊功能（`Engage`、`Frontline`、`AP Damage`、`AD Damage`、`Scaling`、`Peel`、`Pick`、`Lane Pressure`），採主副標籤分權計分、跨路英雄去重，並分為四級健康燈號（`HEALTHY`、`THIN`、`CRITICAL 1-BAN RISK`、`BANKRUPT`）。
- **Evidence Cards** — 零 LLM 延遲的決定論戰術結論標題，點擊可展開 4 區塊稽核證據卡：公式拆解、選手英雄池衝擊、8 大功能覆蓋差額、比分與覆寫脈絡。
- **Coach Override** — 提供互斥狀態覆寫（`Must Ban`、`Comfort`、`Backup`、`Ignore`）與可複選戰術標籤（`Reveal Cost`、`Ban Bait`、`Draft Insurance`），自動持久化於瀏覽器 `localStorage`，並可（經確認後）重置示範資料。
- **90-Second War Room** — 專為場間投影設計的決策視圖，內建 90 秒倒數計時器與三張行動巨卡：`1. BAN THIS`、`2. HOLD / UNLOCK THIS`、`3. PROTECT THIS PLAYER`。
- **Coach Prep Sheet** — 套用 `@media print` 省墨排版的一頁式可列印球探準備單，並支援一鍵 `Copy Markdown` 匯出。
- **Counterfactual Regret Drawer (Compare A/B)** — 針對選用／保留或 Ban 方案進行並排 A/B 比較，直接對照 Draft Debt／Opponent Debt 差額、剩餘英雄池深度與決策後的功能覆蓋變化。
- **JSON Import Dialog** — 瀏覽器端 `GRID Summary JSON` 匯入對話框，內建 Zod 結構驗證與 Fearless 語意檢查；檔案驗證失敗時清楚列出錯誤且不覆蓋現有狀態。
- **Champion Tokens** — 線上顯示 Data Dragon 英雄頭像，離線、圖片載入失敗或列印模式下自動切換為自繪純 SVG 戰術徽章。

---

## 快速開始（Quick Start）

```bash
npm install
npm run dev              # 啟動本機 Vite 開發伺服器
npm test                 # 執行 Vitest 測試套件
npm run build            # 型別檢查並建置純靜態正式版檔案
npm run precommit:check  # 掃描受追蹤檔案是否違反原始資料與合規規則
```

離線將 GRID 原始資料聚合成摘要 JSON：

```bash
npm run ingest -- <data/raw/xxx.jsonl | .jsonl.zst | dir> <output.json> \
  --team-a <id> --team-b <id> [--since YYYY-MM-DD] [--format BO5|BO3] [--series-id <id>]
```

---

## 系統架構（Architecture）

Fearless Draft Lab 是純靜態前端網頁應用程式（Vite 6、React 19、TypeScript strict、Tailwind CSS v4、Zustand、Zod、Lucide React、Vitest；離線 CLI 使用 `tsx` + `fzstd`），無後端、無登入，選角狀態（比分、覆寫、檢視、匯入的資料集）儲存於瀏覽器 `localStorage`。

`src/engine` 為**零 React 依賴的純函數**計算引擎（不引入 React、Zustand 或任何瀏覽器 API）。

```text
fearless-draft-lab/
├── scripts/          # 離線 GRID 摘要轉換與儲存庫合規掃描腳本
└── src/
    ├── engine/       # 純函數計分與數學引擎（零 React 依賴）
    ├── data/         # Zod Schema、英雄功能標籤與虛構 BO5 示範 JSON
    ├── store/        # Zustand 狀態管理與含驗證的 localStorage 持久化
    └── components/   # 戰術主面板、War Room、Prep Sheet、Regret Drawer、匯入與 UI 元件
```

---

## 公式摘要（Formula Summary）

- **Draft Debt** — 結合選手英雄池消耗、選後 8 大功能覆蓋懲罰與選配的 `Reveal Cost`，再乘上未來權重 `W_future`，量化「現在鎖下我方這隻英雄對後續場次的機會成本」。以當下加權優先度（`W_now * P`）扣除 Draft Debt 後得出 `NetPickScore`，並決定論式判定 `PLAY NOW`、`HOLD FOR LATER` 或 `CONDITIONAL` 燈號。
- **Opponent Debt** — 不僅依原始強度排序敵方 Ban 位（`OppDebtBan`），更衡量單一 Ban 對敵方木桶選手舒適池的抽乾程度，以及將敵方團隊功能推向破產的破壞力，並依系列賽剩餘長度加權。
- **Score-State Risk** — 將全部 9 種 BO5 比分狀態（`0:0` 至 `2:2`，BO3 比分亦映射至對應槓桿狀態）對映至 `(W_now, W_future)` 權重：領先時（`2:1`）傾向保留王牌，面臨淘汰邊緣時（`1:2` 或 `0:2`）轉為全力求生，而在決勝局 Game 5（`2:2`）則將未來債務嚴格歸零。

完整數學定義、二分圖跨位爭用匹配與黃金驗算表請見 [`docs/02_PRODUCT_SPECIFICATION.md`](docs/02_PRODUCT_SPECIFICATION.md) 第 3 節。

---

## 資料與 IP 合規聲明（Compliance）

### GRID Raw Data Non-Redistribution Policy

- 本專案使用 GRID 提供的官方賽事資料**僅於本機離線處理**。原始檔案（`.jsonl`、`.ndjson`、`.zst` 及整個 `data/raw/` 資料夾）**永不提交、永不上傳、永不部署**，由 `.gitignore` 第一道攔截、`scripts/check-compliance.ts`（`npm run precommit:check`）第二道攔截。
- 公開儲存庫與 Vercel 部署站台僅包含由 `scripts/ingest-grid.ts` 產生的不可逆**聚合摘要**（每位選手各英雄的 `wins/games`、賽區 Pick/Ban 率與功能標籤），不含逐事件時間軸，亦無法反推原始紀錄。逐行匯入目前解析本專案假設的 `RawGameLine` 格式（`scripts/lib/types.ts`）；串接實際 GRID 匯出格式時僅需調整 `scripts/lib/ingest/parse.ts`。
- 隨附的公開示範資料集（`src/data/demo-bo5-game4.json`）採用**虛構隊伍與選手**（**Summit Blue vs Apex Red**，Game 4 @ `2:1`），專為戰術示範設計，不代表任何真實隊伍或選手。

---

## 瀏覽器支援（Browser Support）

以桌面為主（建議寬度 1280px 以上）。桌面 Chrome 與 Edge 已通過自動化檢查（載入、Regret 抽屜、匯入框焦點鎖定、列印模式、斷網 SVG 降級、清除 `localStorage`）。Safari／WebKit 已在桌面與 iPhone 模擬中確認可顯示；手機可開啟，但三欄版面較擠。

---

## 已知限制（Known Limitations）

- 版面以桌面為主：手機螢幕上欄位會被截斷。
- 匯入的 JSON 需符合專案 schema；GRID 原始資料須先以 `npm run ingest` 離線轉換。
- 英雄頭像來自 Riot Data Dragon；離線或列印時改顯示 SVG 徽章。

---

## 法律聲明與授權（Legal & License）

> Fearless Draft Lab isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

英雄名稱與 Data Dragon 頭像依 Riot Games 開發者政策使用；離線與列印模式自動切換為自繪純 SVG 戰術徽章，不重製 Riot 美術素材。

**授權條款：** [MIT](LICENSE) © 2026 SHIH TSE KAO
