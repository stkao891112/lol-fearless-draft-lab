# AI Workflow Showcase — Fearless Draft Lab

> **Best AI-Powered Workflow Story** · [Live Demo](https://lol-fearless-draft-lab.vercel.app/) · [Back to README](README.md)

## Part 1 · The Problem We Handed to AI

*We had 20 hours to build a draft tool coaches would actually trust — so the AI had to make our math more transparent, not more magical.*

Esports coaches make Fearless Draft pick-and-ban decisions under a 90-second clock. In that window, a runtime LLM is a liability: stage play cannot wait on external API latency, and a single hallucinated matchup claim destroys coaching trust. We deliberately kept LLMs out of the product itself. Every score, coverage bar, and recommendation in Fearless Draft Lab comes from a deterministic, inspectable engine.

Instead, we applied AI to our **engineering workflow** inside JetBrains WebStorm—coordinating specialized models to stress-test formula thresholds upfront, parallelize implementation against frozen interface contracts, and audit every diff with reproducible execution evidence.

<!-- SCREENSHOT: Deterministic Tactical Board alongside JetBrains WebStorm workspace -->

## Part 2 · Spec-First with a Multi-Model Review Board

Rather than trusting one generalist thread, we ran a role-separated workflow in JetBrains WebStorm so specification, coding, and review never shared blind spots.

### Model Roster

| Model | Role | Why |
|---|---|---|
| **Claude Opus** | Lead architect (specs, `T0` contracts, golden tests) | Locks shared interfaces and acceptance rules upfront |
| **MiniMax-M4** | Parallel implementation sub-agents | Fast feature throughput inside fixed `T0` boundaries |
| **DeepSeek V4.1 Flash** | Diff-only code auditor | Audits `git diff` only; requires `file:line` plus execution proof |
| **Gemini 4 Neon** | Architecture & checklist reviewer | Verifies structural invariants and compliance checklists |
| **Gemini 4 Carbon** | Threshold verifier & docs author | Audits formula cutoffs and writes clear technical prose |
| **Gemini Helium** | Progress consolidator | Tracks cross-block status with minimal context overhead |

Before coding began, **Gemini 4 Carbon** caught a critical flaw: a `PLAY NOW` threshold of `35` created a `2:1` demo dead end—advising coaches to *Hold Azir* with zero green alternatives. Lowering it to `20` let **Hwei** (`23.11`) light up green.

<!-- SCREENSHOT: PLAY NOW threshold calibration (35 → 20, Hwei 23.11 at 2:1) in WebStorm -->

## Part 3 · Test-First in WebStorm + Junie

Parallel AI coding only stays reliable when implementation agents cannot rewrite their own grading rubric. Before delegating any block to **MiniMax-M4**, **Claude Opus** encoded our human-reviewed specification ([`docs/02_PRODUCT_SPECIFICATION.md`](docs/02_PRODUCT_SPECIFICATION.md) §3.8) into shared `T0` TypeScript contracts and golden tests, backed by a standalone Python verifier ([`docs/verify_golden_math.py`](docs/verify_golden_math.py)).

Our core rule never changed: **golden tests came from the human-approved spec, and AI-written implementations had to pass tests that implementation agents were forbidden to modify.** Working in JetBrains WebStorm, every block followed a strict red-to-green gate:

- Commit `T0` types, stubs, and golden assertions first so the suite starts red.
- Run parallel implementation sub-agents while `tsc` (including strict `exactOptionalPropertyTypes`, requiring `?: T | undefined` on optional props) and Vitest enforce contracts.
- Merge only after all golden fixtures pass unmodified.

<!-- SCREENSHOT: Block 02 golden tests red → green in WebStorm -->
<!-- SCREENSHOT: Running python docs/verify_golden_math.py verification in WebStorm terminal -->

## Part 4 · Where AI Was Wrong — and How We Caught It

- **Block 03 State Store** — *What the AI produced:* Four store defects: BO3 score incompatibility, missing semantic validation of overrides, no persisted-version check, and a demo reset that left storage behind. *How we detected it:* **DeepSeek V4.1 Flash** diff review. *Fix:* Patched with regression tests B1–B4 (`src/store/review-fixes.test.ts`).
- **Block 06 Multi-Screen Contract** — *What the AI produced:* Flip states hardcoded to BO5 scores (breaking BO3), no `Esc` shortcut to the main board, and an empty-list edge case in `allDebtZero`. *How we detected it:* **DeepSeek V4.1 Flash** diff review with a reproduction script. *Fix:* Added BO3/BO5 flip support, `Esc` return, and the empty-list guard with tests (`86b430b`).
- **Block 07 GRID Offline Ingestion** — *What the AI produced:* Five defects: ISO `startedAt` timezone sorting, per-role player uniqueness, path casing, repo-root `cwd`, and strict CLI flags. *How we detected it:* **Gemini 4 Neon** review with execution evidence per item. *Fix:* Hardened sorting, paths, role uniqueness, and CLI validation (`45fcbfc`).
- **Block 08 JSON Import Dialog** — *What the AI produced:* Five **MiniMax-M4** bugs: persisted-state reset on import, silent read failures, stale requests overwriting newer results, numeric hotkeys leaking into background scores, and an unreset file input. *How we detected it:* **DeepSeek V4.1 Flash** harness reproducing races and hotkey leaks. *Fix:* Patched all five with red-without-fix regression tests (`b52de6c`).
- **Block 05 Toast IDs** — *What the AI produced:* Colliding `sonner` toast IDs. *How we detected it:* **DeepSeek V4.1 Flash** reading package source. *Fix:* Namespaced store toast IDs (`store-<id>`) so they can no longer collide with other toasts, with a regression test.

<!-- SCREENSHOT: Block 08 modal hotkey-leak regression tests passing in WebStorm -->

## Part 5 · Measurable Outcome

| Metric | Value |
|---|---|
| **Actual Build Time** | ~3 h logged for Blocks 02–08 (Block 01 not logged) of a 20 h budget |
| **Automated Test Suite (Vitest)** | 40 test files, 534 tests, 100% passing |
| **AI Defects Caught Before Release** | 18 documented defects caught before release (4+1+3+5+5) |
| **Golden Test Fixtures Written in the Spec Before Code** | yes ([`docs/02` §3.8](docs/02_PRODUCT_SPECIFICATION.md)) |

Across Blocks 02–08 we logged 179 minutes of active build and review time (15 + 33 + 16 + 24 + 17 + 53 + 21 min, from our session logs), intercepting 18 defects across Blocks 03, 05, 06, 07, and 08 before release.

<!-- SCREENSHOT: Vitest 40 test files / 534 tests 100% passing in JetBrains WebStorm -->

*AI didn't replace our judgment; it made every number in this tool checkable.*

---

[Launch Live App](https://lol-fearless-draft-lab.vercel.app/) · [Return to README](README.md)
