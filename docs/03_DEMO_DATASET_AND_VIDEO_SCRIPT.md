# 03 · 示範資料集藍圖、3 分鐘英文 Demo 腳本與驗收標準

> 文件狀態：v1.0（2026-12-16）｜主筆：Opus 5.5｜30 隻鎖定陣容：Neon 驗證｜閾值：Carbon 校正
> 本文件的每一個數字都已用 docs/02 §3 公式全精度重算，結果即 docs/02 §3.8 黃金驗算表。**改資料 = 改黃金表 = 改 Vitest**，三者同步。

---

## 1. 示範資料集規格：`src/data/demo-bo5-game4.json`

### 1.1 系列賽設定

| 欄位 | 值 |
|---|---|
| `seriesId` | `demo-smb-apx-bo5` |
| `format` | `BO5` |
| `source` | `DEMO_FICTIONAL`（虛構隊伍與選手，數值為示範設計） |
| 我方（左欄，`ourTeam`） | **Summit Blue**，`tag: "SMB"`，`side: "BLUE"` |
| 對手（右欄，`opponent`） | **Apex Red**，`tag: "APX"`，`side: "RED"` |
| 目前場次 | **Game 4**，比分 **`2:1`**（SMB 領先） |
| `currentBans` | `[]`（Game 4 尚未 Ban） |

> 本產品的 `BLUE`／`RED` 代表「我方欄／對手欄」的顯示位置，**不是**遊戲內的藍方／紅方陣營。`GameDraftRecord.bluePicks` 一律存我方的 5 隻。

### 1.2 Game 1–3 已鎖定的 30 隻不重複英雄（Fearless Lockout）

| 場次 | 勝方 | SMB（TOP / JGL / MID / BOT / SUP） | APX（TOP / JGL / MID / BOT / SUP） |
|---|---|---|---|
| G1 | **SMB** | K'Sante / Vi / Orianna / Varus / Rell | Rumble / Sejuani / Taliyah / Kalista / Nautilus |
| G2 | **APX** | Gnar / Maokai / Ahri / Jinx / Braum | Renekton / Skarner / Corki / Kai'Sa / Alistar |
| G3 | **SMB** | Jax / Xin Zhao / Syndra / Ezreal / Renata Glasc | Aatrox / Viego / Yone / Ashe / Rakan |

Data Dragon id 注意：`KSante`、`XinZhao`、`Kaisa`、`Renata`（Renata Glasc）、`MonkeyKing`（Wukong）、`JarvanIV`、`LeeSin`、`Leblanc`。Schema 的 `id` 用 Data Dragon key，`name` 用顯示名。

驗收：30 個 id 互不重複（`SeriesDatasetSchema.superRefine` 會擋），且不出現在任何選手的剩餘池（下表已排除）。

### 1.3 Game 4 剩餘英雄 Meta 資料（`champions`，只列剩餘池用到的 28 隻；30 隻鎖定英雄另需 meta 條目，Pick/Ban 率可填 0.30／0.10 預設值，標籤照常填）

| 英雄 | pickRate | banRate | 合計 | primaryTags | secondaryTags |
|---|---|---|---|---|---|
| Aurora | 0.30 | 0.20 | 0.50 | AP_DAMAGE, PICK | LANE_PRESSURE |
| Ornn | 0.30 | 0.10 | 0.40 | FRONTLINE, ENGAGE | — |
| Poppy | 0.20 | 0.15 | 0.35 | FRONTLINE, PEEL | ENGAGE |
| Wukong | 0.35 | 0.20 | 0.55 | ENGAGE, AD_DAMAGE | FRONTLINE |
| Jarvan IV | 0.30 | 0.15 | 0.45 | ENGAGE, PICK | FRONTLINE |
| Azir | 0.35 | 0.35 | 0.70 | SCALING, AP_DAMAGE | LANE_PRESSURE |
| Hwei | 0.30 | 0.25 | 0.55 | AP_DAMAGE, PICK | SCALING |
| Viktor | 0.20 | 0.10 | 0.30 | SCALING, AP_DAMAGE | — |
| Xayah | 0.35 | 0.15 | 0.50 | AD_DAMAGE, PEEL | — |
| Lucian | 0.30 | 0.15 | 0.45 | AD_DAMAGE, LANE_PRESSURE | — |
| Draven | 0.10 | 0.10 | 0.20 | LANE_PRESSURE, AD_DAMAGE | — |
| Thresh | 0.30 | 0.15 | 0.45 | PICK, PEEL | ENGAGE |
| Nami | 0.30 | 0.10 | 0.40 | PEEL, LANE_PRESSURE | ENGAGE |
| Jayce | 0.30 | 0.20 | 0.50 | LANE_PRESSURE, AD_DAMAGE | — |
| Gwen | 0.25 | 0.20 | 0.45 | AP_DAMAGE, SCALING | FRONTLINE |
| Camille | 0.20 | 0.10 | 0.30 | PICK | LANE_PRESSURE |
| Lee Sin | 0.45 | 0.30 | 0.75 | PICK, LANE_PRESSURE | ENGAGE |
| Nidalee | 0.25 | 0.15 | 0.40 | LANE_PRESSURE, PICK | AP_DAMAGE |
| Graves | 0.20 | 0.10 | 0.30 | AD_DAMAGE | LANE_PRESSURE |
| LeBlanc | 0.30 | 0.20 | 0.50 | PICK, AP_DAMAGE | — |
| Sylas | 0.35 | 0.20 | 0.55 | AP_DAMAGE | ENGAGE |
| Cassiopeia | 0.15 | 0.05 | 0.20 | SCALING, AP_DAMAGE | — |
| Zeri | 0.35 | 0.20 | 0.55 | SCALING, AD_DAMAGE | — |
| Caitlyn | 0.35 | 0.10 | 0.45 | LANE_PRESSURE, AD_DAMAGE | — |
| Smolder | 0.20 | 0.05 | 0.25 | SCALING | — |
| Leona | 0.40 | 0.20 | 0.60 | ENGAGE, FRONTLINE | — |
| Lulu | 0.25 | 0.10 | 0.35 | PEEL | SCALING |
| Karma | 0.20 | 0.10 | 0.30 | LANE_PRESSURE, PEEL | — |

> $M$ 只用「合計」，拆分僅為資料真實感；實作時以 `pickRate + banRate` 計算。

### 1.4 Summit Blue（我方）五路剩餘英雄池

| 選手 | 位置 | 英雄 | 分層 | w/n | counterValue | 預設教練標籤 | 備註 |
|---|---|---|---|---|---|---|---|
| **Bastion** | TOP | Aurora | COMFORT | 5/7 | 0.50 | `REVEAL_COST` | Top/Mid 搖擺；藏起來不想太早曝光 |
| | | Ornn | COMFORT | 4/6 | 0.45 | — | 我方主要前排 |
| | | Poppy | BACKUP | 1/2 | 0.60 | `DRAFT_INSURANCE` | Low Sample (n=2) |
| **Kestrel** | JGL | Wukong | SIGNATURE | 9/12 | 0.55 | — | |
| | | Jarvan IV | COMFORT | 5/8 | 0.45 | — | |
| | | Poppy | COMFORT | 4/5 | 0.80 | `DRAFT_INSURANCE` | Poppy 指派選手；反制 Lee Sin |
| **Soren** | MID | **Azir** | **SIGNATURE** | 11/14 | 0.65 | — | 後期 AP Scaling 王牌 |
| | | Hwei | COMFORT | 6/8 | 0.70 | — | 穩健備案 |
| | | Viktor | BACKUP | 2/3 | 0.40 | — | |
| | | Aurora | BACKUP | 1/2 | 0.50 | `REVEAL_COST` | 跨位；Low Sample (n=2) |
| **Vale** | BOT | Xayah | SIGNATURE | 10/13 | 0.55 | — | |
| | | Lucian | COMFORT | 5/7 | 0.50 | — | |
| | | Draven | BACKUP | 1/1 | 0.40 | — | Low Sample (n=1) |
| **Halden** | SUP | Thresh | SIGNATURE | 8/11 | 0.60 | — | |
| | | Nami | COMFORT | 5/8 | 0.50 | — | |
| | | Poppy | BACKUP | 0/0 | 0.60 | `DRAFT_INSURANCE` | No Games |

$R_{\text{eff}}$：Bastion **1.85**（最薄 → War Room `PROTECT THIS PLAYER`）、Kestrel 2.50、Soren 2.45、Vale 2.10、Halden 2.10。
二分圖最大匹配 = 5（TOP: Aurora/Ornn、JGL: Wukong/Jarvan IV/Poppy、MID: Azir/Hwei、BOT: Xayah/Lucian、SUP: Thresh/Nami）。

### 1.5 Apex Red（對手）五路剩餘英雄池

| 選手 | 位置 | 英雄 | 分層 | w/n | counterValue | 預設教練標籤 | 備註 |
|---|---|---|---|---|---|---|---|
| **Ironside** | TOP | Jayce | SIGNATURE | 8/11 | 0.55 | — | |
| | | Gwen | COMFORT | 4/6 | 0.50 | — | 只有副標籤 Frontline（0.5×0.75） |
| | | Camille | BACKUP | 1/2 | 0.40 | — | Low Sample (n=2) |
| **Corvid** | JGL | **Lee Sin** | SIGNATURE | 10/13 | 0.75 | **`BAN_BAIT`** | 看起來該 Ban，實際上我方 Poppy 能反制；`counterHint: "Poppy"` |
| | | Nidalee | BACKUP | 2/4 | 0.50 | — | |
| | | Graves | BACKUP | 2/3 | 0.35 | — | |
| **Quill** | MID | LeBlanc | SIGNATURE | 9/12 | 0.60 | — | |
| | | Sylas | COMFORT | 5/7 | 0.55 | — | 副標籤 Engage（0.5×0.75） |
| | | Cassiopeia | BACKUP | 1/2 | 0.40 | — | Low Sample (n=2) |
| **Rook** | BOT | Zeri | SIGNATURE | 9/12 | 0.55 | — | |
| | | Caitlyn | COMFORT | 4/7 | 0.50 | — | |
| | | Smolder | BACKUP | 1/2 | 0.35 | — | Low Sample (n=2) |
| **Marrow** | SUP | **Leona** | **COMFORT** | 7/9 | 0.60 | — | **唯一 Comfort，也是全隊唯一主開團＋主前排** |
| | | Lulu | BACKUP | 2/4 | 0.40 | — | 非強開 |
| | | Karma | BACKUP | 1/3 | 0.35 | — | 非強開 |

$R_{\text{eff}}$：Ironside 2.10、Corvid 1.70、Quill 2.10、Rook 2.10、**Marrow 1.45**（Bottleneck Spotlight）。

**故事保證（已驗算）：**

| 劇情點 | 數值證據 |
|---|---|
| Ban `Leona` → `0 Comfort Left` | Marrow 剩 Lulu、Karma，皆 BACKUP |
| Ban `Leona` → `Engage & Frontline DOUBLE BANKRUPTCY` | APX Engage 1.625 → **0.875**（Lee Sin 副 0.5 ＋ Sylas 副 0.375）；Frontline 1.125 → **0.375**（只剩 Gwen 副 0.375） |
| `Leona` 是 Ban #1 | `2:1` 81.26、`1:2` 75.38、`2:2` 73.54，三種比分都第 1 |
| `2:1` Hold Azir / Play Hwei | Azir Debt 71.17 → HOLD；Hwei Net 23.11、Debt 29.20 → PLAY NOW |
| `1:2` Unlock Azir | Azir Debt 16.95、Net 88.82 → PLAY NOW，且為我方 NetPick 最高 → War Room 卡 2 顯示 `UNLOCK AZIR` |
| `2:2` Zero Debt | 所有 DraftDebt = 0.00 |
| `Lee Sin` Ban Bait | 原 OppDebtBan 72.30（會是 #2）→ 移出清單，Zeri 63.37 遞補 #2 |
| `Aurora` Reveal Cost | `2:1` $D_{\text{reveal}} = 25$ → Debt 60.66 → CONDITIONAL |
| `Poppy` Draft Insurance | $D_{\text{pool}}$ 30.00 + 20 = 50.00 → Debt 57.23 → CONDITIONAL |

### 1.6 JSON 片段範例（格式示意）

```json
{
  "schemaVersion": 1,
  "seriesId": "demo-smb-apx-bo5",
  "format": "BO5",
  "source": "DEMO_FICTIONAL",
  "generatedAt": "2026-12-16T00:00:00.000Z",
  "ourTeam": {
    "id": "smb", "name": "Summit Blue", "tag": "SMB", "side": "BLUE",
    "players": [
      { "id": "smb-mid", "handle": "Soren", "role": "MID", "pool": [
        { "championId": "Azir", "tier": "SIGNATURE", "wins": 11, "games": 14, "counterValue": 0.65, "defaultTacticalTags": [] },
        { "championId": "Hwei", "tier": "COMFORT",   "wins": 6,  "games": 8,  "counterValue": 0.70, "defaultTacticalTags": [] },
        { "championId": "Viktor", "tier": "BACKUP",  "wins": 2,  "games": 3,  "counterValue": 0.40, "defaultTacticalTags": [] },
        { "championId": "Aurora", "tier": "BACKUP",  "wins": 1,  "games": 2,  "counterValue": 0.50, "defaultTacticalTags": ["REVEAL_COST"] }
      ]}
    ]
  },
  "opponent": {
    "id": "apx", "name": "Apex Red", "tag": "APX", "side": "RED",
    "players": [
      { "id": "apx-jgl", "handle": "Corvid", "role": "JGL", "pool": [
        { "championId": "LeeSin", "tier": "SIGNATURE", "wins": 10, "games": 13, "counterValue": 0.75, "defaultTacticalTags": ["BAN_BAIT"], "counterHint": "Poppy" }
      ]}
    ]
  },
  "champions": [
    { "id": "Azir", "name": "Azir", "pickRate": 0.35, "banRate": 0.35,
      "primaryTags": ["SCALING", "AP_DAMAGE"], "secondaryTags": ["LANE_PRESSURE"] }
  ],
  "completedGames": [
    { "gameNumber": 1, "winner": "BLUE",
      "bluePicks": ["KSante", "Vi", "Orianna", "Varus", "Rell"],
      "redPicks": ["Rumble", "Sejuani", "Taliyah", "Kalista", "Nautilus"], "bans": [] }
  ],
  "currentBans": []
}
```

（Bans 欄 Demo 留空：Fearless 下 Ban 不鎖死，且不影響本資料的任何計算。）

---

## 2. 3 分鐘公開 Demo 影片逐秒分鏡腳本

**規格：** 1920×1080、30fps、瀏覽器全螢幕（隱藏書籤列）、系統縮放 100%、滑鼠游標放大＋點擊光圈。旁白英文總字數 **391 字**，約 150 wpm → 純講話 2:36，加停頓後於 **2:50 前講完**，2:50–2:58 片尾，總長 **≤ 2:58**。

**錄製前狀態：** 點 `Reset Demo` → 比分 `2:1` → Main Board；Lee Sin 的 `BAN_BAIT` **先手動清除**（為了在 1:45 段落現場示範覆寫）。

### 段落 A · 0:00–0:25 Hook & Core Thesis（58 words）

| 時間 | 畫面動作（Visual Action） | 英文旁白（English Voiceover） | 中文拍攝提示 |
|---|---|---|---|
| 0:00–0:08 | 黑底白字逐行出現：`Game 1 → 10 champions gone` / `Game 3 → 30 champions gone`，30 個 SVG 徽章依序變灰 | "In Fearless Draft, every champion you lock in is gone for the rest of the series." | 用 Lockout 橫條直接錄屏放大做動畫，免另做素材 |
| 0:08–0:17 | 畫面切成兩半：左「Best pick right now?」劃掉；右「What does this pick cost us in Game 5?」亮起 | "So the real question isn't 'what's the best pick right now?' It's 'what does this pick cost us in Game 5?'" | 語氣在 "Game 5" 加重 |
| 0:17–0:25 | Logo 淡入 → 主畫面全景（Main Board @ 2:1） | "This is Fearless Draft Lab. Every early pick borrows from Game 5. Draft Debt shows the bill before you pay it." | Slogan 同步以字幕打在畫面下方 |

### 段落 B · 0:25–1:05 Main Board & 1-Ban Double Bankruptcy (Leona)（90 words）

| 時間 | 畫面動作 | 英文旁白 | 中文拍攝提示 |
|---|---|---|---|
| 0:25–0:33 | 游標掃過頂部 Scoreboard `SMB 2:1 APX` 與 30 隻 Lockout 橫條 | "We're Summit Blue, up two–one going into Game 4. Thirty champions are already locked out." | 讀成 "two–one"，不要讀 "two to one" |
| 0:33–0:40 | 依序框選左欄 → 右欄 → 中欄（半透明高亮框） | "On the left, our remaining pools. On the right, Apex Red's. In the middle, the tactical core." | 高亮框用錄影軟體後製，每欄停 2 秒 |
| 0:40–0:48 | 滑鼠移到 Ban #1 `Leona 81.26`，點開 Evidence Card | "Our top ban is Leona, at eighty-one. Why? Open the evidence card." | 點擊後停 1 秒讓側欄完全展開 |
| 0:48–0:58 | 證據卡 ② `Pool Impact` 顯示 Marrow：Leona → `0 COMFORT LEFT`；③ 顯示 Engage 1.63→0.88、Frontline 1.13→0.38 變紅，紅警 `ENGAGE & FRONTLINE DOUBLE BANKRUPTCY` 閃爍 | "Their support, Marrow, has one comfort pick left — Leona. Ban her, and Apex Red's Engage and Frontline both drop below one. That's a double bankruptcy from a single ban." | 這是第一個「哇」點，可放慢 10%；紅警閃爍要錄完整 |
| 0:58–1:05 | 證據卡 ① `Formula Breakdown` 四條權重橫條特寫 | "No black-box win rate. Every number comes from a public formula you can expand, check, and override." | 鏡頭 zoom-in 到公式欄 |

### 段落 C · 1:05–1:45 Score-State Flip（2:1 Hold Azir → 1:2 Unlock Azir → 2:2 Zero Debt）（89 words）

| 時間 | 畫面動作 | 英文旁白 | 中文拍攝提示 |
|---|---|---|---|
| 1:05–1:12 | 關證據卡；左欄 Soren 列放大：`Azir ⏸ HOLD 71.17` | "Now the decision that wins series. Our mid, Soren, has Azir — his signature." | |
| 1:12–1:24 | 點開 Azir 證據卡：Soren 2.45→1.45、Scaling 0.73 BANKRUPT；再指向旁邊 `Hwei ▶ PLAY +23.11` | "At two–one, picking Azir now costs seventy-one points of Draft Debt: Soren's pool shrinks and our Scaling goes bankrupt for Game 5. So the tool says: Hold Azir, play Hwei — still a green light at plus twenty-three." | 琥珀燈與綠燈要同框 |
| 1:24–1:36 | 點比分 `1:2`：Azir 卡片閃一下，琥珀 → 翡翠綠 `PLAY NOW +88.82`、Debt 16.95；理由變 `Unlock Azir…` | "Flip the score to one–two. Now there may be no Game 5. Azir's debt falls to seventeen, and the card flips: Unlock Azir, play your ace now." | 第二個「哇」點；點擊前停 0.5 秒製造期待 |
| 1:36–1:45 | 點比分 `2:2`：所有 Debt 數字歸 0.00，全欄綠燈 | "At two–two, there's no future to save for. Every debt is zero." | 結束時切回 `2:1`（不入鏡，後製剪掉） |

### 段落 D · 1:45–2:20 90-Second War Room, Coach Override (Lee Sin Ban Bait) & 1-Page Prep Sheet（73 words）

| 時間 | 畫面動作 | 英文旁白 | 中文拍攝提示 |
|---|---|---|---|
| 1:45–1:58 | 按 `W` 進 War Room，按 `Space` 開始倒數 01:30；三巨卡：`BAN LEONA`／`HOLD AZIR · Play instead: HWEI`／`PROTECT BASTION` | "Between games, coaches get about ninety seconds. War Room mode cuts everything down to three calls: ban Leona, hold Azir, protect Bastion — our thinnest pool." | 計時器要在畫面中真實跑動 |
| 1:58–2:10 | 按 `M` 回 Main Board；右鍵右欄 `Lee Sin` → Override Popover → 勾 `Ban Bait`；Lee Sin 從 Ban 排行（原 #2）滑出到 `Bait Watch`，Zeri 遞補 #2 | "Coaches stay in charge. Our analyst flags Lee Sin as ban bait: they want us to waste a ban, and Poppy answers it. One click, and Lee Sin leaves the ban list." | Popover 動作放慢；確認 Bait Watch 顯示 `Counter ready: Poppy` |
| 2:10–2:20 | 按 `P` 進 Coach Prep Sheet → `Ctrl+P` 顯示白底列印預覽（1 頁）→ 關閉 → 點 `Copy Markdown` 出現 `Copied` toast | "Then print the one-page Coach Prep Sheet, or copy it as Markdown for the team channel." | 列印預覽頁數要清楚看到「1 page / 1 頁」 |

### 段落 E · 2:20–2:50 GRID Offline Compliance Architecture & JetBrains WebStorm + Junie Workflow（61 words）

| 時間 | 畫面動作 | 英文旁白 | 中文拍攝提示 |
|---|---|---|---|
| 2:20–2:32 | 架構圖動畫：`GRID raw (.jsonl/.zst) → ingest-grid.ts → summary JSON → browser`，raw 區塊加鎖頭與 `never committed`；切終端機跑 `npx tsx scripts/check-compliance.ts` → `✔ Compliance OK` | "Under the hood: GRID match data is aggregated offline by our ingest script. Raw files never touch the public repo, and a compliance check blocks them before every commit." | 架構圖用 docs/02 §2.1 改繪；終端機字級 18pt 以上 |
| 2:32–2:42 | WebStorm 畫面：`golden.test.ts` 全綠（Vitest 面板） | "The scoring engine is pure TypeScript, pinned by golden Vitest cases." | 綠勾數量要入鏡 |
| 2:42–2:50 | WebStorm 中 Junie 面板：顯示一段 Prompt 與產生的測試 Diff；右下角疊 `AI_SHOWCASE.md` 標題 | "We built it in WebStorm with Junie, writing those tests before the engine — the full story is in our AI Showcase." | 這段是 $1,000 加碼獎伏筆，素材從 Block 02 就要截 |

### 段落 F · 2:50–2:58 Outro（20 words）

| 時間 | 畫面動作 | 英文旁白 | 中文拍攝提示 |
|---|---|---|---|
| 2:50–2:58 | 回 War Room 三巨卡全景 → 淡出到 Logo＋Live URL＋GitHub URL＋Riot 聲明小字 | "Fearless Draft Lab. Every early pick borrows from Game 5 — now you can see the bill before you pay it." | 片尾停留 ≥ 2 秒讓評審抄網址 |

**字數統計：** A 58 ＋ B 90 ＋ C 89 ＋ D 73 ＋ E 61 ＋ F 20 = **391 words**。若試錄超過 2:58，優先刪 B 段 "In the middle, the tactical core."（−6）與 D 段 "Coaches stay in charge."（−4）。

---

## 3. 參賽提交前最終驗收清單（Definition of Done & Judging Acceptance Checklist）

### 3.1 功能（對照 docs/01 §4.1）

- [ ] 開 Live URL（無痕視窗、無快取）→ 3 秒內顯示 Main Board @ `2:1`
- [ ] Lockout 橫條顯示 30 隻，且雙方池中無任何一隻鎖定英雄
- [ ] 9 種比分皆可切換；`2:1` Azir HOLD、`1:2` Azir PLAY NOW、`2:2` 全部 Debt 0.00
- [ ] Ban #1 = Leona 81.26，紅警 `ENGAGE & FRONTLINE DOUBLE BANKRUPTCY`、Marrow `0 COMFORT LEFT`
- [ ] Lee Sin 預設在 Bait Watch；清除 Ban Bait 後回到 #2（72.30）
- [ ] Evidence Card 4 區塊數值與 docs/02 §3.8 一致（抽 Azir、Hwei、Leona、Poppy）
- [ ] Override：組 A 互斥、組 B 可複選、`MUST_BAN`↔`BAN_BAIT` 互斥 toast、重新整理後仍保留、`Reset Demo` 還原
- [ ] War Room：倒數、暫停、重置、三巨卡內容隨比分變化；1280×720 不捲動
- [ ] Prep Sheet：Chrome 列印預覽 A4 與 Letter 皆 1 頁、白底；`Copy Markdown` 貼到記事本格式正確
- [ ] 鍵盤 `1`–`9`、`W`、`P`、`M`、`Esc`、`Space`、`R` 可用

### 3.2 技術品質

- [ ] `npm run test` 全綠（含 §3.8 黃金測資、二分圖人工測資、Schema 拒絕重複英雄測資）
- [ ] `npm run build` 無錯誤、無 TypeScript 警告；`tsc --noEmit` strict 通過
- [ ] `npx tsx scripts/check-compliance.ts` → `✔ Compliance OK`
- [ ] `git log --all -- '*.jsonl' '*.zst' '*.ndjson' 'data/raw/*'` 無任何結果（歷史也沒推過）
- [ ] Lighthouse（Desktop）Performance ≥ 90、Accessibility ≥ 90
- [ ] Data Dragon 斷網測試：頭像全部改為 SVG 徽章，無破圖

### 3.3 評審交付物（Devpost）

- [ ] Devpost 選對組別：**Category 2 — League of Legends Macro Scouting & Draft Management**，並勾選 **Best AI-Powered Workflow Story**
- [ ] 公開 GitHub repo 連結（README 英文定稿、含 Live URL、影片、安裝步驟、合規與 Riot 聲明）
- [ ] Live URL（Vercel）可公開存取，無需登入
- [ ] Demo 影片 ≤ 3:00、YouTube 公開或不公開連結、有英文字幕（自動字幕需人工校正）
- [ ] `AI_SHOWCASE.md` 五段式完成，截圖 ≥ 6 張
- [ ] 時數紀錄：docs/04 進度表勾選完成，總時數 ≤ 20h 有記錄
- [ ] **提交時間 ≤ 2027-01-11 23:59 (Asia/Taipei)**（官方死線 2027-01-13 03:00 前預留 > 24h）
- [ ] 提交後用另一個瀏覽器（未登入）重新打開 Devpost 頁、影片、Live URL、repo 各一次
