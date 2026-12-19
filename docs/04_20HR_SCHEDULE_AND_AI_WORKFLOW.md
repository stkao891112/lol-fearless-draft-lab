# 04 · 20 小時開發進度表、AI 協作分工與加碼獎攻略

> 文件狀態：v1.0（2026-12-16）｜主筆：Opus 5.5
> **硬上限 20 小時。** 每個 Block 開始與結束都在下方「時數紀錄」寫下實際時間；`AI_SHOWCASE.md` 與 Devpost 會引用這份紀錄。

---

## 1. 20 小時精確切分：10 個 2-Hour Sprint Blocks

**每個 Block 的固定節奏：** 0:00–0:05 讀本表與上一個 Block 的「交接一行」→ 0:05–1:45 實作 → 1:45–1:55 跑 `npm run test` ＋ `npm run build` → 1:55–2:00 commit ＋寫交接一行＋截 1 張 Junie／WebStorm 素材圖。

### Block 01（H01–H02）：專案鷹架、Zod Schema 與完整 Demo 資料

- [x] `npm create vite@latest . -- --template react-ts`；裝 `tailwindcss @tailwindcss/vite zustand zod lucide-react`、dev：`vitest tsx fzstd @types/node`
- [x] `tsconfig` 開 `strict`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`
- [x] `src/data/schema.ts` 照 docs/02 §2.2 完整實作
- [x] `src/data/demo-bo5-game4.json`：30 隻鎖定＋28 隻剩餘 meta＋雙方 10 位選手池（docs/03 §1）
- [x] `schema.test.ts`：Demo 通過 `parse`；複製一份把 G2 改成重複英雄 → 必須失敗
- [x] **檢查點：** Demo JSON 通過 Zod；`git status` 無 raw 檔

### Block 02（H03–H04）：純函數計分引擎＋ Vitest 黃金測資全綠

- [x] **先寫測試**：`golden.test.ts` 把 docs/02 §3.8.1～§3.8.6 全部數值寫成 `it.each`（Junie 生成 → 人工逐列對照）
- [x] `constants.ts`（權重表、BO3 映射、閾值）、`shrinkage.ts`、`coverage.ts`（含 Blast Radius）、`matching.ts`、`priority.ts`、`debt.ts`、`ban.ts`、`bottleneck.ts`
- [x] `evaluateSeries(dataset, scoreState, overrides): EvaluatedSeries` 單一入口
- [x] **檢查點（硬）：** 黃金測資 100% 通過。未通過不得進 Block 03 —— 寧可把 Block 03 的理由引擎延後，也不帶著錯誤數字做 UI

### Block 03（H05–H06）：Zustand 狀態庫＋決定論理由引擎

- [x] `useDraftStore.ts`（docs/02 §7）：`setScore`、`setStatus`（`MUST_BAN`↔`BAN_BAIT` 互斥）、`toggleTag`、`resetDemo`、`persist`（key `fdl:v1`）
- [x] `localStorage` 損毀時的降級（Zod 驗證失敗 → 載 Demo ＋ toast）
- [x] `reasons.ts`：docs/02 §4.2 全部模板＋ `EvidenceCard` 組裝；`reasons.test.ts` 對 Azir@2:1、Azir@1:2、Leona、Lee Sin Bait 驗證完整字串
- [x] **檢查點：** 在瀏覽器 console 呼叫 store 切比分，輸出的 headline 與 docs/02 §5.3 線框圖文字一致

### Block 04（H07–H08）：主戰情室 UI 上半部

- [x] Tailwind `@theme` 色彩 token（docs/02 §5.1）
- [x] `SeriesScoreboard`（比分、場次、9 顆比分按鈕、鍵盤 `1`–`9`、模式切換）
- [x] `LockoutStrip`（30 隻，依場次分組、藍框／紅框）
- [x] `PoolColumn` ×2（左藍、右紅；選手列＋ $R_{\text{eff}}$ ＋英雄卡＋分層徽章＋燈號＋Low Sample 標籤；Protect／Bottleneck 標記）
- [x] 暫用文字縮寫徽章代替頭像（P1 再換）
- [x] **檢查點：** 1440×900 與 1280×720 截圖，三欄不重疊

### Block 05（H09–H10）：主戰情室 UI 核心區

- [x] `BanBoard`（排行＋分數條＋DOUBLE BANKRUPTCY 紅警＋Bait Watch 列）
- [x] `FunctionMatrix`（8 列 × SMB／APX，hover Ban 列時預覽 after）
- [x] `EvidenceCard` 側欄（4 區塊，`Esc` 關閉）
- [x] `OverridePopover`（右鍵／長按／`⋯` 按鈕；依陣營隱藏不適用選項）
- [x] **檢查點：** 依 docs/03 §2 段落 B、C 手動走一次，畫面數字與黃金表一致

### Block 06（H11–H12）：90-Second War Room ＋ Coach Prep Sheet

- [x] `WarRoom`：90 秒計時器（`Space`／`R`、30 秒琥珀、10 秒紅色脈動）＋三巨卡選取邏輯（docs/02 §5.3）
- [x] `PrepSheet`：7 區塊（docs/02 §5.4）＋ `@media print` 白底＋ `Copy Markdown`（含 fallback textarea）
- [x] **檢查點：** Chrome 列印預覽 A4 ＋ Letter 都是 1 頁；War Room 在 1280×720 不捲動

### Block 07（H13–H14）：**[P0 凍結線]** GRID 離線腳本＋合規檢查＋首次部署

- [x] `scripts/ingest-grid.ts`（docs/02 §6.1）：先用自製 5 行假 `.jsonl` 測試（假檔放 `data/raw/`，被 `.gitignore` 擋住）
- [x] `scripts/check-compliance.ts`（docs/02 §6.2）＋ `package.json` script
- [x] Vercel 連 GitHub repo，部署成功，取得 Live URL（https://lol-fearless-draft-lab.vercel.app/）
- [x] **P0 凍結判定（硬砍線）：** 以下全部打勾才可進 Block 08，否則 Block 08 改為「補 P0」
  - [x] 黃金測資全綠
  - [x] docs/03 §2 段落 A～D 可在 Live URL 上完整走完
  - [x] `check-compliance` 通過
  - [x] Live URL 無痕視窗可開

### Block 08（H15–H16）：**[P1 加分線]** Regret 抽屜＋JSON 匯入＋SVG 徽章

- [x] `RegretDrawer`（PICK 與 BAN 兩種模式；數字對照 docs/02 §3.8.6：Azir vs Hwei Regret 41.98、Leona vs Lee Sin 8.96）
- [x] `Import GRID Summary JSON`（`safeParse`、前 5 個錯誤、失敗保留原資料）
- [x] `ChampionToken`：Data Dragon 頭像（版本號寫在 constants）＋ `onError`／列印／離線改 SVG（縮寫＋分層色環＋主功能圖示）
- [x] **H16 結束強制停止新功能**（未完成的 P1 項目從 UI 隱藏，不留半成品）

### Block 09（H17–H18）：英文 README 定稿＋`AI_SHOWCASE.md`＋全瀏覽器／列印 QA

- [x] README 英文化：Live URL、影片連結（先留位）、Quick Start、Architecture、Formula 摘要（連 docs/02）、Compliance、Riot 聲明
- [x] `AI_SHOWCASE.md`：依本文件 §4 五段式，插入 Block 01～08 累積的截圖
- [x] QA：Chrome／Edge 自動化 10 項全過；WebKit 桌面＋iPhone 模擬可顯示（手機版面擠，已列 README 限制）；Firefox 自動化環境無法啟動，待人工確認；列印＋斷網＋`localStorage` 清除已驗
- [x] 加 `LICENSE`（MIT）

### Block 10（H19–H20）：錄影、剪輯、上傳、送出 Devpost

> 2026-12-19：暫緩，使用者先依 `docs/manual/操作說明書.html` 自行試用；Firefox 實機、iPhone 實機待人工確認。

- [ ] 錄前狀態設定（docs/03 §2「錄製前狀態」）→ 分段錄 A～F，每段最多錄 3 次
- [ ] 剪輯：加字幕（英文）、片頭片尾、確認總長 ≤ 2:58
- [ ] 上傳 YouTube（公開或不公開）→ 回填 README 影片連結 → commit ＋ push
- [ ] Devpost 表單：組別 Category 2 ＋勾選 Best AI-Powered Workflow Story、repo、Live URL、影片、文字說明（從 README 精簡）
- [ ] 跑 docs/03 §3 驗收清單全部項目 → **Submit**

### 時數紀錄（每個 Block 結束時填）

| Block | 日期 | 開始 | 結束 | 實際時數 | 累計 | 交接一行（下次從哪裡開始） |
|---|---|---|---|---|---|---|
| 01 | 12/19 | 未記錄 | 13:22 | 未記錄 | — | 鷹架＋Schema＋Demo 資料（commit `daed2a8`；開始時間未記錄） |
| 02 | 12/19 | 13:22（推估） | 13:37 | 0.25h（commit 推估） | — | 引擎 10 模組＋`evaluateSeries` 完成，253 測試全綠（黃金 115 筆）；§3.8 已校正 8 筆 `.xx5` 與 Regret 41.98。下次：Block 03 `useDraftStore`（MUST_BAN↔BAN_BAIT 互斥在 store 層實作）＋`reasons.ts` |
| 03 | 12/19 | 13:48 | 14:21 | 0.55h | — | store＋reasons 引擎（`8a1fa9f`） |
| 04 | 12/19 | 14:43 | 14:59 | 0.27h | — | 主戰情室上半部 |
| 05 | 12/19 | 19:40 | 20:04 | 0.40h | — | Tactical Core（`1fd024e`） |
| 06 | 12/19 | 20:13 | 20:30 | 0.28h | — | War Room＋Prep Sheet |
| 07 | 12/19 | 20:39 | 21:32 | 0.88h | — | P0 凍結＋首次部署 |
| 08 | 12/19 | 21:56 | 22:17 | 0.35h | ≈3.0h（02～08，01 未記錄） | Regret＋Import＋ChampionToken（`b52de6c`） |
| 09 | 12/19 | 22:47 | 23:50 | 1.05h | ≈4.0h（01 未記錄） | 英文 README＋zh-TW、AI_SHOWCASE、LICENSE、匯入 3 項補強、QA、中文操作說明書 `docs/manual/操作說明書.html`。**Block 10 暫緩**：使用者先自行試用，之後再決定錄影時程；AI_SHOWCASE 截圖待手動補 |
| 10 | | | | | | |

> 累計若在 Block 07 結束時 > 15h：Block 08 整段取消，直接進 Block 09。累計 ≥ 19h 時立刻開始錄影，不再改程式。

---

## 2. 日曆排程建議（2026-12-16 ～ 2027-01-12）

原則：**週末做需要長時間專注的 Block（引擎、UI 核心），平日晚間做邊界清楚的 Block**；避開 12/24、12/25、12/31、1/1 晚間；**2027-01-11（一）晚間完成提交**，比官方死線（2027-01-13 03:00 台北時間）提早 24 小時以上。

| 週次 | 日期 | 時段 | Block | 備註 |
|---|---|---|---|---|
| W0 | 12/16（三）～12/18（五） | — | 準備 | 讀 docs 01～04；註冊 Devpost、確認 GRID 資料存取、WebStorm＋Junie 安裝登入 |
| W1 | **12/19（六）** | 下午 | **Block 01** | |
| | **12/20（日）** | 下午 | **Block 02** | 引擎最重要的一天，前一晚不要熬夜 |
| W2 | **12/23（三）** | 晚間 | **Block 03** | |
| | 12/24～12/25 | — | 休息 | 節日 |
| | **12/26（六）** | 下午 | **Block 04** | |
| | **12/27（日）** | 下午 | **Block 05** | |
| W3 | **12/30（三）** | 晚間 | **Block 06** | |
| | 12/31～1/1 | — | 休息 | 跨年 |
| | **1/2（六）** | 下午 | **Block 07** | **P0 凍結判定**；當天必須有 Live URL |
| | **1/3（日）** | 下午 | **Block 08** | P1；若 P0 未凍結改補 P0 |
| W4 | **1/6（三）** | 晚間 | **Block 09** | 文件與 QA |
| | **1/9（六）** | 下午 | **Block 10** | 錄影剪輯；當晚可先存 Devpost 草稿 |
| | 1/10（日） | 彈性 | 緩衝 | 只做重錄或修 Blocker；使用時數計入 20h 上限 |
| | **1/11（一）** | **晚間** | **正式提交** | 跑 docs/03 §3 清單 → Submit → 用未登入瀏覽器複查 |
| | 1/12（二） | — | 不動 | 只在發現連結失效時修正（不改程式） |

---

## 3. 多模型＋JetBrains 工具鏈黃金分工指南

| 工具／模型 | 負責 | 不負責 | 交付證據（給 `AI_SHOWCASE.md`） |
|---|---|---|---|
| **JetBrains WebStorm + Junie** | 核心 IDE；Vitest 測試驅動生成（先寫 `golden.test.ts` 再寫引擎）；元件拆分與重構；Tailwind class 整理；執行與除錯 | 公式設計與閾值決策（由規格決定，Junie 只照規格實作） | **全程留存**：每個 Block ≥ 1 張 Junie Prompt＋Diff 截圖；重構前後對照；Vitest 面板全綠截圖 |
| **Claude Opus 5.5** | 核心架構、本規格主稿、複雜互動元件（Evidence Card、War Room 選取邏輯、Override 互斥）、整合除錯、最終數字裁定 | 大量機械填資料、純文案潤稿 | 規格 diff、除錯紀錄（問題 → 根因 → 修正） |
| **Gemini 4 Neon** | 公式邊界條件審查（例：`2:2` 時 $W_{\text{future}} = 0$ 是否讓任何分母或分支出錯）、UI 視覺層次升級建議 | 直接改檔 | 審查意見清單＋被採納／否決的理由 |
| **Gemini 4 Carbon** | 英文 README、`AI_SHOWCASE.md`、UI 微文案（燈號、toast、錯誤訊息）、3 分鐘影片講稿精修（保持 380–420 字） | 技術正確性判斷 | 文案修改前後對照 |
| **GPT-6 Luna (Max)** | 規格寫死的機械工作：照 docs/03 §1 表格填 `demo-bo5-game4.json`、批次產生 SVG 徽章 | 任何需要判斷的工作 | 產出檔＋ Zod 驗證通過截圖 |
| **DeepSeek V4.1 Flash (Max)** | 免費交叉驗算：拿 docs/02 §3 公式獨立重算 §3.8 黃金表；資料 JSON 與表格逐列對照；`check-compliance` 測試案例（故意放違規檔看會不會被擋） | 下結論（意見須對照原始碼查證） | 驗算對照表（兩份獨立計算一致的證據） |

**交叉驗證規則：** 黃金表至少有兩份獨立計算一致（本規格的 Python 腳本＋ DeepSeek 或 Vitest 實作）才算定案；任一數字不一致時，由 Opus 讀公式與資料原文裁定，並更新本文件。

**Junie 素材截圖清單（最少 6 張，Block 編號為建議時點）：**

1. Block 01：Junie 依 Zod Schema 生成型別與 `schema.test.ts`
2. Block 02：Junie 依黃金表生成 `it.each` 測資（**紅燈**狀態）
3. Block 02：引擎完成後同一畫面**全綠**
4. Block 05：Junie 把 `PoolColumn` 拆成子元件的重構 Diff
5. Block 06：Junie 生成 `@media print` 樣式＋列印預覽
6. Block 07：Junie 生成 `check-compliance.ts` 並擋下故意放入的 `.jsonl`

---

## 4. `AI_SHOWCASE.md` 奪獎模板大綱（Best AI-Powered Workflow Story，$1,000）

> 目標讀者：評審。用英文撰寫（Carbon 精修），每段 ≤ 200 字＋ 1～2 張截圖，總長控制在 5 分鐘讀完。

### Part 1 · The Problem We Handed to AI（問題定義）

- 一句話：*We had 20 hours to build a draft tool coaches would actually trust — so the AI had to make our math more transparent, not more magical.*
- 說明為什麼刻意**不用 LLM 當產品功能**（90 秒決策不能等 API、不能有幻覺），而是把 AI 用在「開發流程」。

### Part 2 · Spec-First with a Multi-Model Review Board（規格先行＋多模型審查）

- 流程圖：Neon 設計公式 → Carbon 驗算與校正閾值 → Opus 寫成完整規格與黃金表 → DeepSeek 獨立重算。
- **關鍵故事：** Carbon 發現 `PLAY NOW` 門檻若為 35，`2:1` 時 Demo 會出現「Hold Azir 但沒有任何綠燈替代」的死路；門檻改為 20 後 Hwei 以 23.11 亮綠燈。附前後數字對照。

### Part 3 · Test-First in WebStorm + Junie（測試先行）

- 截圖：Junie 把黃金表轉成 `it.each` → 全紅 → 引擎實作 → 全綠。
- 強調「AI 寫的測試來自人類審過的規格，AI 寫的實作必須通過 AI 不能改的測試」。

### Part 4 · Where AI Was Wrong — and How We Caught It（AI 出錯與攔截）

- 至少列 2 個真實案例（開發中記錄），格式：`What the AI produced → How we detected it (test / review / cross-check) → Fix`。
- 候選題材：跨位英雄在覆蓋值中被重複計算（二分圖去重修正）、`exactOptionalPropertyTypes` 下的型別錯誤、列印時跨頁。

### Part 5 · Measurable Outcome（可量化成果）

| 指標 | 數值（Block 09 填） |
|---|---|
| 實際開發時數 | __ / 20h |
| 黃金測資數量／通過率 | __ / 100% |
| AI 生成程式碼占比（Junie diff 行數估計） | __% |
| 被測試或審查攔下的 AI 錯誤數 | __ |
| 多模型交叉驗算一致的數字數量 | __ |

- 結尾一句：*AI didn't replace our judgment; it made every number in this tool checkable.*

---

## 5. 奪獎勝率升級備忘錄（Post-MVP Stretch Backlog：等主線全部做完再評估是否加做）

> **啟動原則（嚴格防範圍膨脹）：** 本節 4 項高投報率加分策略**不排入前 20 小時主線**，避免干擾 P0～P2 必交付閉環。**一律等 Block 01～10（或至少 P0＋P1＋初版部署）全部完成後，再視剩餘時間與體力決定要不要挑選加做**（目標：將綜合得獎率由 ~30% 推升至 55%～65%）。

- [ ] **升級 1（預估 +15% 勝率｜約 1.5–2h）：內建「真實 Cloud9 戰隊（由官方 GRID 離線聚合）」雙資料集一鍵切換**
  - **為什麼做**：主審即為 Cloud9 教練與分析師；看到自家戰隊真實選手的英雄池厚度與第五場選角債務，共鳴度與信任感遠勝純虛構戰隊。
  - **合規做法**：絕不上傳原始 GRID 檔；於本機跑 `scripts/ingest-grid.ts` 將官方資料包中的 Cloud9 賽事轉為去事件化的統計摘要 JSON（`src/data/c9-grid-summary.json`，先過 `check-compliance.ts`），頂部加一組切換鈕 `[Game 4 Textbook Case | C9 Real GRID Scouting]`（一組抓眼球、一組演示 1-Ban 雙破產教科書劇本）。

- [ ] **升級 2（預估 +10% 勝率｜約 1.5h）：「What-If 點擊試鎖模擬（Simulate Pick / Ban）」即時預覽帳單變化**
  - **為什麼做**：讓評審不只點 9 顆比分按鈕，還能親手點擊任意英雄模擬「假設這場鎖掉／Ban 掉這隻」，強化互動爽感以抗衡大型多人團隊作品。
  - **極簡做法**：不改核心演算法，只在前端狀態暫存 `simulatedLocks: string[]`，直接丟進現成純函數 `evaluateSeries()` 重算；點擊瞬間中欄 8 大功能條動態下降、破產紅警閃爍並顯示 `Projected Next-Game Debt` 差額，附 `[Undo What-If]` 一鍵還原。

- [ ] **升級 3（預估 +10% 加碼獎勝率｜約 0.5h）：於 Repo 根目錄補上英文版 `.junie/guidelines.md`**
  - **為什麼做**：`.junie/guidelines.md` 是 JetBrains 官方最推崇的 Junie AI 工作流最佳實踐；放進 Repo 能向 JetBrains 評審直接證明團隊深度駕馭其工具鏈，而非事後補截圖。
  - **內容要點**：明列專案三大硬約束供 Junie 遵守——① `src/engine/` 純函數零 React 依賴、② `golden.test.ts` 黃金測資為規格真相不可由 AI 竄改以求過測、③ GRID 原始檔合規攔截紅線。

- [ ] **升級 4（預估 +10% 整體完成度｜彈性 +6～8h）：視情況解開個人 20h 軟上限，集中打磨視覺質感與英文影片**
  - **背景說明**：官方截止日為 `2027-01-13 03:00`（台北時間），並無官方 20 小時工時限制（20h 為個人控時預算）。
  - **加時投向**：若主線做完仍有餘裕，多撥出的 6～8 小時**不加雜碎新功能**，全部砸在三件事：① C9 真實 GRID 數據清洗驗證、② 電競戰情室高對比動態光影與過場質感、③ 3 分鐘英文 Demo 影片的清晰配音、硬字幕與節奏精剪。

- [ ] **升級 5（個人體驗加分｜主線完成後再提問確認）：`EN / 繁中` 切換開關（含英雄名稱與 UI 標籤中文化）**
  - **啟動時機**：等 Block 01～10 主線全部完成且仍有時間餘裕時，**主動提問使用者是否加做**（預設仍維持 `EN`，確保評審開站與錄影直接是英文）。
