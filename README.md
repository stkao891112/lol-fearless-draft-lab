**English** | [繁體中文](README.zh-TW.md)

# Fearless Draft Lab

> **Every early pick borrows from Game 5. Draft Debt shows the bill before you pay it.**

A series-wide Fearless Draft resource ledger for professional *League of Legends* coaching staffs — built for the **Cloud9 x JetBrains: Sky's The Limit Hackathon** (**Category 2 — League of Legends Macro Scouting & Draft Management** & **Best AI-Powered Workflow Story**).

- **Live demo:** https://lol-fearless-draft-lab.vercel.app/
- **Demo video:** _coming soon_
- **AI Showcase:** [`AI_SHOWCASE.md`](AI_SHOWCASE.md)

---

## Elevator Pitch

In Fearless Draft, every champion you lock in Game 1 is gone for the rest of the series. Most draft tools still answer a single-game question: *"What's the best next pick?"* **Fearless Draft Lab** answers the series question: *"What does this pick cost us in Game 5?"*

We turn each champion into a **Draft Debt** score — a transparent formula built from player pool depth, team function coverage, and the current series score. Ban one champion and see the opponent's Engage and Frontline go bankrupt. Flip the score from `2:1` to `1:2` and watch *"Hold Azir"* flip to *"Unlock Azir — play your ace now"*. No black-box win rate: every number expands into an evidence card, and the coach can override anything.

---

## Features

- **Series Scoreboard & Fearless Lockout Strip** — Switch across all 9 BO5 score states (`0:0` to `2:2`, with BO3 score mapping support) and inspect completed-game Fearless lockouts. Preloaded with a fictional BO5 scenario (**Summit Blue vs Apex Red**, Game 4 at `2:1`).
- **Player Pool Columns** — Side-by-side 5-role remaining pools (`Signature/Ace`, `Comfort`, `Backup`) with Empirical Bayes low-sample badges and bottleneck player indicators (cross-role flex contention is factored into the scores and explained in evidence cards).
- **Ban Board** — Ranks enemy ban targets by **Opponent Debt**, highlights single-ban blast radius and double-bankruptcy warnings, pins `Must Ban` targets, and separates `Ban Bait` picks into a Bait Watch row.
- **Function Coverage Matrix** — Tracks 8 team functions (`Engage`, `Frontline`, `AP Damage`, `AD Damage`, `Scaling`, `Peel`, `Pick`, `Lane Pressure`) with primary/secondary tag weights, cross-role deduplication, and four health bands (`HEALTHY`, `THIN`, `CRITICAL 1-BAN RISK`, `BANKRUPT`).
- **Evidence Cards** — Deterministic tactical headlines (zero LLM latency) that expand into a 4-part audit card: formula breakdown, player pool impact, 8-function coverage delta, and score/override context.
- **Coach Override** — Mutually exclusive status overrides (`Must Ban`, `Comfort`, `Backup`, `Ignore`) and stackable tactical tags (`Reveal Cost`, `Ban Bait`, `Draft Insurance`), persisted in browser `localStorage`, with a confirmed demo reset.
- **90-Second War Room** — Projection-ready intermission view featuring a 90-second countdown timer and three action cards: `1. BAN THIS`, `2. HOLD / UNLOCK THIS`, and `3. PROTECT THIS PLAYER`.
- **Coach Prep Sheet** — Printable single-page scouting brief styled with ink-saving `@media print` rules, paired with one-click `Copy Markdown` export.
- **Counterfactual Regret Drawer (Compare A/B)** — Side-by-side A/B comparison for pick/hold or ban choices showing Draft Debt / Opponent Debt deltas, remaining pool depth, and post-decision function coverage.
- **JSON Import Dialog** — Browser loader for aggregated `GRID Summary JSON` files with Zod structural and Fearless semantic validation; invalid files surface clear errors without overwriting current state.
- **Champion Tokens** — Displays Data Dragon portraits online and automatically falls back to custom pure-SVG tactical tokens when offline, on image error, or in print mode.

---

## Quick Start

```bash
npm install
npm run dev              # Start local Vite dev server
npm test                 # Run Vitest test suite
npm run build            # Type-check and build static production bundle
npm run precommit:check  # Scan tracked files for raw-data & compliance violations
```

Offline GRID raw-to-summary ingestion:

```bash
npm run ingest -- <data/raw/xxx.jsonl | .jsonl.zst | dir> <output.json> \
  --team-a <id> --team-b <id> [--since YYYY-MM-DD] [--format BO5|BO3] [--series-id <id>]
```

---

## Architecture

Fearless Draft Lab is a purely static client-side web application (Vite 6, React 19, strict TypeScript, Tailwind CSS v4, Zustand, Zod, Lucide React, Vitest; `tsx` + `fzstd` for offline CLI) with no backend, no login, and the draft state (score, overrides, view, imported dataset) persisted in browser `localStorage`.

`src/engine` is a pure-function calculation engine with **zero React dependencies** (no React, Zustand, or browser API imports).

```text
fearless-draft-lab/
├── scripts/          # Offline GRID summary ingestion & repo compliance scanner
└── src/
    ├── engine/       # Pure-function scoring & math engine (zero React dependencies)
    ├── data/         # Zod schemas, champion function tags, and fictional BO5 demo JSON
    ├── store/        # Zustand state store with validated localStorage persistence
    └── components/   # Tactical board, War Room, Prep Sheet, Regret Drawer, Import & UI tokens
```

---

## Formula Summary

- **Draft Debt** — Measures the future-series cost of locking one of our champions now by combining player pool depletion, post-pick 8-function coverage penalties, and optional `Reveal Cost`, scaled by `W_future`. Subtracting Draft Debt from immediate weighted priority (`W_now * P`) produces `NetPickScore` and a deterministic `PLAY NOW`, `HOLD FOR LATER`, or `CONDITIONAL` signal.
- **Opponent Debt** — Ranks enemy ban candidates (`OppDebtBan`) not just by raw priority, but by how severely a single ban drains an opponent's bottleneck comfort pool and pushes their team functions into bankruptcy, scaled by remaining series length.
- **Score-State Risk** — Maps all 9 BO5 score states (`0:0` through `2:2`, with BO3 scores mapped onto equivalent BO5 leverage states) to `(W_now, W_future)` weights, shifting recommendations from conserving aces when ahead (`2:1`) to spending everything when facing elimination (`1:2` or `0:2`), while setting future debt strictly to zero in Game 5 (`2:2`).

Full mathematical definitions, bipartite flex-contention matching, and golden verification tables are documented in Section 3 of [`docs/02_PRODUCT_SPECIFICATION.md`](docs/02_PRODUCT_SPECIFICATION.md) *(specification written in Traditional Chinese)*.

---

## Compliance

### GRID Raw Data Non-Redistribution Policy

- Official match data provided by GRID is processed **strictly offline on local machines**. Raw files (`.jsonl`, `.ndjson`, `.zst`, and the entire `data/raw/` directory) are **never committed, uploaded, or deployed**, enforced first by `.gitignore` and second by `scripts/check-compliance.ts` (`npm run precommit:check`).
- The public repository and Vercel deployment contain only irreversible **aggregated summaries** generated by `scripts/ingest-grid.ts` (per-player champion `wins/games`, regional pick/ban rates, and function tags), with no per-event timelines or reconstructible raw records. Line-by-line ingestion currently parses the assumed `RawGameLine` schema (`scripts/lib/types.ts`); connecting a specific GRID export format only requires adapting `scripts/lib/ingest/parse.ts`.
- The bundled public demo dataset (`src/data/demo-bo5-game4.json`) uses **fictional teams and players** (**Summit Blue vs Apex Red**, Game 4 at `2:1`) designed for tactical demonstration and does not represent any real team or player.

---

## Browser Support

Desktop-first (best at 1280 px wide or more). Automated checks passed on desktop Chrome and Edge (load, Regret drawer, import dialog focus trap, print mode, offline SVG fallback, cleared `localStorage`). Safari/WebKit rendering checked in desktop and iPhone emulation; on a phone the app opens but the three-column layout is cramped.

---

## Known Limitations

- Desktop-first layout: phone screens show truncated columns.
- Imported JSON must follow the project schema; GRID data must first be converted offline with `npm run ingest`.
- Champion portraits load from Riot Data Dragon; offline or in print, SVG tokens are shown instead.

---

## Legal & License

> Fearless Draft Lab isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

Champion names and Data Dragon portraits are used under Riot Games developer policies; offline and print modes switch automatically to custom pure-SVG tactical tokens without reproducing Riot art assets.

**License:** [MIT](LICENSE) © 2026 SHIH TSE KAO
