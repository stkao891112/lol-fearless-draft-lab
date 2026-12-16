# 01 · 功能範圍矩陣、砍線原則與評分對齊

> 文件狀態：v1.0（2026-12-16）｜主筆：Opus 5.5｜優先序校正：Carbon｜架構與公式：Neon
> 本文件決定「做什麼、先做什麼、絕對不做什麼」。實作細節一律以 [`02_PRODUCT_SPECIFICATION.md`](02_PRODUCT_SPECIFICATION.md) 為準。

---

## 1. 目標使用者

| 角色 | 需要什麼 | 使用時機 |
|---|---|---|
| **主教練（Head Coach）** | 在 BO5 全系列中分配英雄資源；場間 90 秒內拍板 Ban 與保留 | 賽前、場間 |
| **分析師（Analyst）** | 把對手剩餘英雄池與破口整理成一頁準備單；賽後複盤 | 賽前、賽後 |
| **戰術位選手（隊長／打野／輔助）** | 一眼看懂「這場不能用掉誰」「對面誰最怕被 Ban」 | 場間 |

不是給一般玩家的排位 BP 小幫手（見第 5 節 Out-of-Scope）。

---

## 2. 四大真實使用情境

| # | 情境 | 時間壓力 | 使用者動作 | 產品輸出 |
|---|---|---|---|---|
| S1 | **賽前 BO5 資源分配** | 低（數小時） | 載入對手與我方英雄池，逐一切換 9 種比分看「哪些英雄該留到後面」 | 各比分下的 `HOLD FOR LATER` 清單、我方 `Bottleneck Player`、Coach Prep Sheet 列印版 |
| S2 | **場間更新鎖角** | 中（場間休息數分鐘） | 輸入剛結束那場的 10 隻英雄與比分 → Fearless Lockout 自動移除 | 雙方剩餘池重算、功能破產矩陣更新 |
| S3 | **場間 90 秒極限決策** | 極高（90 秒） | 切到 `90-Second War Room` | 三張巨卡：`1. BAN THIS`／`2. HOLD / UNLOCK THIS`／`3. PROTECT THIS PLAYER` |
| S4 | **賽後後悔值複盤** | 低 | 用 `Counterfactual Regret` 比較 A/B 方案（例：G4 選 Azir vs 選 Hwei） | 兩方案對 G5 剩餘舒適池與 8 大功能覆蓋的差額帳單 |

---

## 3. 差異化對照表

### 3.1 對傳統 BP 工具

| 面向 | 傳統 BP 工具 | **Fearless Draft Lab** |
|---|---|---|
| 回答的問題 | 「下一選誰勝率最高？」（單場） | 「這一選會讓 Game 5 少掉什麼？」（跨場次） |
| 時間軸 | 只看當下這一場 | 整個 BO5：已鎖 30 隻 → 剩餘池 → 決勝局 |
| 比分感知 | 無 | 9 種比分權重（`Score-State Risk`），同一隻英雄在 2:1 與 1:2 給出相反建議 |
| 核心輸出 | 一個勝率百分比 | `Draft Debt`、`NetPickScore`、決策燈號、`Opponent Debt Inflicted` |
| Ban 邏輯 | Ban 對面最強的英雄 | Ban 會讓對手**功能破產**、**拖垮木桶選手**的英雄（Single-Ban Blast Radius） |

### 3.2 對前屆得獎作 *Cloud9 Draft Assistant* 類型

| 面向 | 前屆類作品 | **Fearless Draft Lab** |
|---|---|---|
| 推薦單位 | 單場下一選推薦 | 跨場次**選角債務帳本** |
| 可信度來源 | 黑盒模型輸出「54.7% 勝率」 | **100% 公開公式**（docs/02 §3），每個分數可展開 **4 區塊證據卡** |
| 人機關係 | 模型說了算 | **Coach Manual Override**：`Must Ban`／`Comfort`／`Backup`／`Ignore` ＋ `Reveal Cost`／`Ban Bait`／`Draft Insurance` |
| 小樣本處理 | 3 場 3 勝 → 100% | 貝氏收縮 $(w+2.5)/(n+5)$ ＋ `Low Sample (n=…)` 標籤 |
| 延遲 | 即時呼叫 LLM | **零 LLM 延遲**：決定論式英文理由模板 |
| 交付物 | 畫面 | 畫面 ＋ 90 秒戰情室 ＋ **一頁列印準備單** |

---

## 4. 功能清單與鐵血砍線（Cut-Line）

**砍線原則（不可協商）：**

1. **13h 檢查點（Block 07 開始）**：P0-1～P0-8 應已完成，Block 07 只做 P0-9 腳本與首次部署。**P0 凍結判定在 Block 07 結束（H14）**：P0 未全綠（Vitest 全過＋ Demo 故事可從頭跑到尾＋已部署 Vercel）→ **P1 整段不開工**，剩餘時數全部用於補 P0 與 P2 交付。
2. **16h 檢查點**：不論 P1 進度，**強制停止新功能**，進入 P2 包裝。
3. 任何功能若會讓 Demo 依賴網路（Data Dragon 除外，且必須有 SVG 降級）或依賴 GRID 原始檔 → 直接砍。
4. 同一功能卡關超過 45 分鐘 → 降級為靜態版或移出範圍，記錄在 `AI_SHOWCASE.md`「取捨」段。

### 4.1 P0（0–14h / Block 01–07，必交付核心 MVP 閉環）

| # | 功能 | 驗收標準（Done 的定義） | 規格位置 |
|---|---|---|---|
| P0-1 | **示範 BO5 資料集＋自動 Fearless Lockout** | 開站即載入 `demo-bo5-game4.json`（Game 4 @ `2:1`）；G1–G3 共 30 隻不重複英雄顯示於 Lockout 橫條，且在雙方池中自動灰階不可選 | 02 §2、03 §1 |
| P0-2 | **9 種 BO5 比分切換器** | `0:0`～`2:2` 九顆按鈕；切換後所有分數 < 100ms 重算；`2:1`→`1:2` 時 Azir 由 `HOLD FOR LATER` 翻成 `PLAY NOW`；資料層支援 BO3 映射 | 02 §3.3 |
| P0-3 | **藍紅雙方五路剩餘英雄池面板** | 左藍（我方）／中戰術核心／右紅（對手）三欄；每位選手顯示剩餘英雄＋ `Signature/Ace`、`Comfort`、`Backup` 分層徽章 | 02 §5 |
| P0-4 | **純函數計分引擎** | 貝氏收縮、`Champion Priority`、`Draft Debt`、`Opponent Debt Inflicted`、二分圖最大匹配（`Flex Contention`）、8 大功能主副分權覆蓋矩陣、`Single-Ban Blast Radius`、`Bottleneck Player`；**黃金測資（02 §3.8）全部通過，容差 ±0.01** | 02 §3 |
| P0-5 | **決定論理由引擎** | 每隻推薦英雄有一句英文戰術結論；點擊展開 4 區塊證據卡；不呼叫任何 LLM | 02 §4.2 |
| P0-6 | **Coach Manual Override** | 組 A 互斥（`Must Ban`／`Comfort`／`Backup`／`Ignore`）、組 B 可複選（`Reveal Cost`／`Ban Bait`／`Draft Insurance`）；存 `localStorage`；`Reset Demo` 一鍵還原 | 02 §4.1 |
| P0-7 | **90-Second War Room** | 90 秒倒數（可暫停／重置）；三張巨卡 `1. BAN THIS`、`2. HOLD / UNLOCK THIS`、`3. PROTECT THIS PLAYER`；投影可讀（最小字級 28px） | 02 §5.3 |
| P0-8 | **Coach Prep Sheet** | 一頁彙整；`@media print` 白底省墨，A4 與 Letter 都不跨頁；`Copy Markdown` 按鈕複製到剪貼簿 | 02 §5.4 |
| P0-9 | **離線 GRID 轉換＋合規掃描腳本** | `npx tsx scripts/ingest-grid.ts <in> <out>` 可把 `.jsonl`/`.zst` 聚合成符合 Zod Schema 的摘要 JSON；`npx tsx scripts/check-compliance.ts` 在發現 raw 檔或逐事件欄位時以非 0 結束 | 02 §6 |

### 4.2 P1（14–16h / Block 08，高價值衝獎加分項）

| # | 功能 | 驗收標準 |
|---|---|---|
| P1-1 | **Counterfactual Regret（A/B 方案後悔值並排比較器）** | 選兩個方案（兩個 Ban，或兩個選用／保留，如 G4 選 `Azir` vs 選 `Hwei`）→ 並排顯示 G5 剩餘舒適池（`R_eff`）、8 大功能覆蓋差額、DraftDebt 差額；Demo 數字須與 02 §3.8.6 一致 |
| P1-2 | **`Import GRID Summary JSON` 互動匯入** | 檔案選擇器 → Zod `safeParse`；失敗時列出前 5 個錯誤路徑並**保留原資料不覆蓋**（錯誤降級復原） |
| P1-3 | **Data Dragon 頭像＋純 SVG 戰術徽章無縫切換** | 線上載入 Data Dragon 頭像；`onError`、離線、列印模式一律改用 SVG Tactical Token（英雄縮寫＋分層色環＋功能圖示） |

### 4.3 P2（16–20h，評審交付與包裝防線）

| # | 交付物 | 驗收標準 |
|---|---|---|
| P2-1 | 英文 `README.md` 定稿 | 含 Live URL、影片連結、安裝與執行步驟、合規聲明、Riot 聲明 |
| P2-2 | `AI_SHOWCASE.md` | 依 docs/04 §4 五段式結構，附 WebStorm + Junie 截圖 ≥ 6 張 |
| P2-3 | 3 分鐘公開 Demo 影片 | 依 docs/03 §2 分鏡；實際長度 2:45–2:58；YouTube 公開或不公開連結 |
| P2-4 | Vercel 正式站煙霧測試 | Chrome／Edge／Firefox／Safari（或 iPad）開站、切比分、War Room、列印預覽皆正常 |

### 4.4 明確不做（Out-of-Scope 紅線）

| 不做 | 原因 |
|---|---|
| LoL 客戶端整合（LCU API、Overlay） | 違反 20h 預算且有 Riot 政策風險 |
| 即時 10 步 BP 倒數模擬器 | 與「跨場次帳本」主軸無關，且是前屆作品的強項，不跟它比 |
| 聊天機器人／即時 LLM 問答 | 延遲與不確定性和「90 秒決策」衝突；理由一律由模板產生 |
| 自訓黑盒 AI 模型 | 小樣本下不可信，也違背「100% 透明」主張 |
| 假精確勝率預測（如 54.7%） | 產品核心主張就是不做這件事 |
| 帳號登入、後端、資料庫 | 純靜態即可完成全部 Demo；`localStorage` 已足夠 |
| 手機原生 App | 目標是教練筆電／投影；只保證平板以上寬度（≥ 1024px）可用 |
| 強依賴 GRID 原始檔才能跑的 Demo | 評審必須開站即用；原始檔也不得公開 |

---

## 5. Devpost 四大評分標準對齊表

| 評分標準 | 我們靠什麼拿滿分 | 評審在 Demo 哪一秒看到 |
|---|---|---|
| **Technological Implementation** | 純函數引擎＋黃金測資（Vitest 全綠截圖）；二分圖最大匹配防跨位重複計算；Zod 單一真相 Schema；離線 GRID 聚合＋自動合規掃描；`localStorage` 持久化 | 影片 2:20–2:50（架構＋合規）、GitHub `src/engine/__tests__` |
| **Design & UX** | 左藍／中核心／右紅符合教練直覺；燈號三色（翡翠綠／琥珀金／灰藍）＋破產紅警；90 秒戰情室三巨卡；一頁列印準備單；所有數字可展開證據卡 | 影片 0:25–1:05、1:45–2:20 |
| **Quality of the Idea** | 「Draft Debt」是 Fearless 賽制專屬的新概念：把跨場次機會成本量化；比分狀態會翻轉建議；Ban 的價值用「對手功能破產」衡量 | 影片 0:00–0:25（Hook）、1:05–1:45（比分翻轉） |
| **Potential Impact** | 可直接用於賽前準備（列印單）與場間決策（90 秒）；架構支援 BO3；只要換掉摘要 JSON 即可套用任何賽區；教練可覆寫，不會被工具綁架 | 影片 1:45–2:20、README |

**加碼獎 Best AI-Powered Workflow Story：** 由 `AI_SHOWCASE.md` 承接（docs/04 §4），重點是「AI 幫我們把公式驗算到小數點後兩位、把 Vitest 黃金測資寫在實作之前」，並用 WebStorm + Junie 的 Prompt／Diff 截圖當證據。
