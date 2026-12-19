// Block 06 T1 實作｜docs/02 §5.3 90-Second War Room。
// 資料一律 useWarRoom()（純資料，UI 只排版）；比分用 store setScore；英雄／選手顯示名用 dataset。
// 版面：h-full + flex + min-w-0，1280×720 不捲動（說明見檔尾）。
import { useEffect, useMemo } from "react";
import type { FunctionTag } from "../../data/schema";
import { TAG_LABEL, fmt2, signed2 } from "../../engine/reasons";
import type { WarRoomCards } from "../../engine/types";
import { useWarRoom } from "../../store/selectors";
import { useDraftStore } from "../../store/useDraftStore";
import { gameNumberOf, scoresFor } from "../ui/constants";
import { isEditableTarget } from "../ui/useGlobalHotkeys";
import { formatClock, useCountdown } from "./useCountdown";

const TIME_UP_TEXT = "TIME — LOCK YOUR DECISION";
const NO_BAN_TEXT = "No ban target";
const NO_PICK_TEXT = "No active pick candidates";

const CARD_TITLE_CLS = "min-w-0 shrink-0 text-[28px] font-bold leading-tight tracking-wide text-muted";
const NAME_CLS = "min-w-0 break-words text-[56px] font-extrabold leading-none tracking-tight text-text";
const LINE_CLS = "min-w-0 break-words text-xl font-semibold leading-snug text-text";
const HEADLINE_CLS = "mt-auto min-w-0 break-words pt-2 text-xs leading-snug text-muted";

/** 卡 1 的破產標記：blastRadius ≥ 2 → DOUBLE BANKRUPTCY、= 1 → BANKRUPTCY、0 → 不顯示 */
function bankruptcyLabel(blastRadius: readonly FunctionTag[]): string | null {
  if (blastRadius.length >= 2) return "DOUBLE BANKRUPTCY";
  if (blastRadius.length === 1) return "BANKRUPTCY";
  return null;
}

interface BanCardProps {
  ban: WarRoomCards["ban"];
  nameById: Map<string, string>;
  handleById: Map<string, string>;
}

function BanCard({ ban, nameById, handleById }: BanCardProps) {
  if (ban === null) {
    return (
      <article data-testid="war-room-card-ban" className="flex min-w-0 flex-col gap-2 overflow-hidden rounded border border-line bg-panel p-4">
        <h2 className={CARD_TITLE_CLS}>1. BAN THIS</h2>
        <p className={LINE_CLS}>{NO_BAN_TEXT}</p>
      </article>
    );
  }
  const name = (nameById.get(ban.championId) ?? ban.championId).toUpperCase();
  const blastText = ban.blastRadius.map(t => TAG_LABEL[t]).join(" & ");
  const bankruptcy = bankruptcyLabel(ban.blastRadius);
  const zeroHandle = ban.zeroComfortPlayerId === null
    ? null
    : (handleById.get(ban.zeroComfortPlayerId) ?? ban.zeroComfortPlayerId);
  return (
    <article data-testid="war-room-card-ban" className="flex min-w-0 flex-col gap-2 overflow-hidden rounded border border-line bg-panel p-4">
      <h2 className={CARD_TITLE_CLS}>1. BAN THIS</h2>
      {ban.pinned && (
        <span className="w-fit shrink-0 rounded border border-hold/60 bg-hold/10 px-2 py-0.5 text-sm font-bold text-hold">
          <span aria-hidden>⚑ </span>MUST BAN
        </span>
      )}
      <p data-testid="war-room-ban-name" className={NAME_CLS}>{name}</p>
      <p data-testid="war-room-ban-score" className="min-w-0 break-words text-4xl font-bold tabular-nums leading-none text-red-side">
        {fmt2(ban.oppDebtBan)}
      </p>
      {blastText !== "" && (
        <p data-testid="war-room-ban-blast" className={LINE_CLS}>{blastText}</p>
      )}
      {bankruptcy !== null && (
        <p data-testid="war-room-ban-bankruptcy" className="min-w-0 break-words text-xl font-bold leading-snug text-bankrupt">
          <span aria-hidden>✕ </span>{bankruptcy}
        </p>
      )}
      {zeroHandle !== null && (
        <p data-testid="war-room-ban-zero-comfort" className="min-w-0 break-words text-xl font-semibold leading-snug text-hold">
          {`${zeroHandle}: 0 Comfort`}
        </p>
      )}
      <p data-testid="war-room-ban-headline" className={HEADLINE_CLS}>{ban.headline}</p>
    </article>
  );
}

interface PickCardProps {
  pick: WarRoomCards["pick"];
  nameById: Map<string, string>;
}

function PickCard({ pick, nameById }: PickCardProps) {
  if (pick === null) {
    return (
      <article data-testid="war-room-card-pick" className="flex min-w-0 flex-col gap-2 overflow-hidden rounded border border-line bg-panel p-4">
        <h2 className={CARD_TITLE_CLS}>2. HOLD / UNLOCK THIS</h2>
        <p className={LINE_CLS}>{NO_PICK_TEXT}</p>
      </article>
    );
  }
  const name = (nameById.get(pick.championId) ?? pick.championId).toUpperCase();
  const kindLabel = pick.kind === "BEST_CONDITIONAL" ? "BEST CONDITIONAL" : pick.kind;
  const playInstead = pick.playInstead;
  const playInsteadName = playInstead === null
    ? null
    : (nameById.get(playInstead.championId) ?? playInstead.championId).toUpperCase();
  return (
    <article data-testid="war-room-card-pick" className="flex min-w-0 flex-col gap-2 overflow-hidden rounded border border-line bg-panel p-4">
      <h2 className={CARD_TITLE_CLS}>2. HOLD / UNLOCK THIS</h2>
      {pick.kind === "BEST_CONDITIONAL" && (
        <span className="w-fit shrink-0 rounded border border-cond bg-cond/10 px-2 py-0.5 text-sm font-bold text-cond">
          (Best Conditional)
        </span>
      )}
      <p className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <span data-testid="war-room-pick-kind" className="shrink-0 text-[28px] font-bold leading-none text-hold">
          {kindLabel}
        </span>
        <span data-testid="war-room-pick-name" className={NAME_CLS}>{name}</span>
      </p>
      <p data-testid="war-room-pick-debt" className={LINE_CLS}>{`Debt ${fmt2(pick.draftDebt)}`}</p>
      {pick.kind === "HOLD" ? (
        playInstead !== null && playInsteadName !== null ? (
          <p data-testid="war-room-pick-instead" className="min-w-0 break-words text-xl font-semibold leading-snug text-play">
            {`Play instead: ${playInsteadName} (${signed2(playInstead.netPickScore)} net)`}
          </p>
        ) : null
      ) : (
        <p data-testid="war-room-pick-net" className="min-w-0 break-words text-xl font-semibold leading-snug text-play">
          {`${signed2(pick.netPickScore)} net`}
        </p>
      )}
      <p data-testid="war-room-pick-headline" className={HEADLINE_CLS}>{pick.headline}</p>
    </article>
  );
}

interface ProtectCardProps {
  protect: WarRoomCards["protect"];
  nameById: Map<string, string>;
  handleById: Map<string, string>;
  roleById: Map<string, string>;
}

function ProtectCard({ protect, nameById, handleById, roleById }: ProtectCardProps) {
  const handle = handleById.get(protect.playerId) ?? protect.playerId;
  const role = roleById.get(protect.playerId);
  const flexName = protect.flexChampionId === null
    ? null
    : (nameById.get(protect.flexChampionId) ?? protect.flexChampionId);
  return (
    <article data-testid="war-room-card-protect" className="flex min-w-0 flex-col gap-2 overflow-hidden rounded border border-line bg-panel p-4">
      <h2 className={CARD_TITLE_CLS}>3. PROTECT THIS PLAYER</h2>
      <p data-testid="war-room-protect-name" className={NAME_CLS}>
        {role === undefined ? handle.toUpperCase() : `${handle.toUpperCase()} (${role})`}
      </p>
      <p data-testid="war-room-protect-comfort" className={LINE_CLS}>
        {`${fmt2(protect.rEff)} comfort left`}
      </p>
      {flexName !== null && (
        <p data-testid="war-room-protect-flex" className="min-w-0 break-words text-xl font-semibold leading-snug text-hold">
          {`Don't flex ${flexName} away from ${handle}.`}
        </p>
      )}
      <p data-testid="war-room-protect-headline" className={HEADLINE_CLS}>{protect.headline}</p>
    </article>
  );
}

// 簽名固定：無 props，具名 export WarRoom。
export function WarRoom() {
  const cards = useWarRoom();
  const dataset = useDraftStore(s => s.dataset);
  const scoreState = useDraftStore(s => s.scoreState);
  const setScore = useDraftStore(s => s.setScore);
  const setView = useDraftStore(s => s.setView);
  const { remaining, running, toggle, reset } = useCountdown();

  // Space 開始／暫停（preventDefault 避免捲動）、R 重置；焦點在輸入元素時不觸發。
  // 1–9／W／P／M 由 App 層的 useGlobalHotkeys 處理，這裡不重做。
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        toggle();
        return;
      }
      if (e.key.toLowerCase() === "r") reset();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { window.removeEventListener("keydown", onKeyDown); };
  }, [toggle, reset]);

  const nameById = useMemo(() => new Map(dataset.champions.map(c => [c.id, c.name])), [dataset]);
  const { handleById, roleById } = useMemo(() => {
    const handles = new Map<string, string>();
    const roles = new Map<string, string>();
    for (const p of [...dataset.ourTeam.players, ...dataset.opponent.players]) {
      handles.set(p.id, p.handle);
      roles.set(p.id, p.role);
    }
    return { handleById: handles, roleById: roles };
  }, [dataset]);

  const scores = scoresFor(dataset.format);
  const isDone = remaining <= 0;
  // ≤30 秒琥珀（text-hold）、≤10 秒紅（text-bankrupt）並每秒脈動（animate-pulse）
  const timerCls = isDone || remaining <= 10
    ? "text-bankrupt animate-pulse"
    : remaining <= 30 ? "text-hold" : "text-text";

  return (
    <section
      data-testid="war-room"
      className="flex h-full w-full min-w-0 flex-col gap-3 overflow-hidden bg-bg p-4 text-text"
    >
      <header className="flex min-w-0 shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="min-w-0 break-words text-lg font-bold tracking-wider text-text">
          {`90-SECOND WAR ROOM · ${dataset.ourTeam.tag} ${scoreState} ${dataset.opponent.tag} · Game ${gameNumberOf(scoreState)}`}
        </h1>
        <span
          data-testid="war-room-timer"
          className={`shrink-0 font-mono text-3xl font-bold tabular-nums leading-none ${timerCls}`}
        >
          {isDone ? TIME_UP_TEXT : formatClock(remaining)}
        </span>
        <button
          type="button"
          data-testid="war-room-toggle"
          onClick={toggle}
          aria-label={running ? "Pause" : "Start"}
          className="shrink-0 rounded border border-line bg-panel px-3 py-1 text-lg leading-none text-text hover:border-muted"
        >
          {running ? "⏸" : "▶"}
        </button>
        <button
          type="button"
          data-testid="war-room-reset"
          onClick={reset}
          aria-label="Reset"
          className="shrink-0 rounded border border-line bg-panel px-3 py-1 text-lg leading-none text-text hover:border-muted"
        >
          ↺
        </button>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {scores.map(s => (
            <button
              key={s}
              type="button"
              data-testid={`war-room-score-${s}`}
              aria-pressed={s === scoreState}
              onClick={() => { setScore(s); }}
              className={s === scoreState
                ? "shrink-0 rounded border border-hold bg-hold/20 px-2 py-0.5 text-xs font-bold tabular-nums text-hold"
                : "shrink-0 rounded border border-line bg-panel px-2 py-0.5 text-xs font-semibold tabular-nums text-muted hover:border-muted"}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-testid="war-room-back"
          onClick={() => { setView("MAIN"); }}
          className="shrink-0 rounded border border-line bg-panel px-2 py-0.5 text-xs font-semibold text-muted hover:border-muted"
        >
          Main Board
        </button>
      </header>

      {/* 三張巨卡：grid-cols-3 + min-w-0 + overflow-hidden，文字過長換行不撐爆、不產生捲軸 */}
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-3 gap-3">
        <BanCard ban={cards.ban} nameById={nameById} handleById={handleById} />
        <PickCard pick={cards.pick} nameById={nameById} />
        <ProtectCard
          protect={cards.protect}
          nameById={nameById}
          handleById={handleById}
          roleById={roleById}
        />
      </div>
    </section>
  );
}

// 1280×720 不捲動的作法（App 的 <main> 在非 PREP 畫面已是 h-screen overflow-hidden）：
//  1. 根 <section> 用 h-full + flex-col + overflow-hidden，自身不產生捲軸。
//  2. header 用 shrink-0 + flex-wrap（內容過長換行而不是撐寬），卡片區用 flex-1 + min-h-0，
//     高度由父層分配，不會撐出 720px。
//  3. 卡片區 grid-cols-3，每張卡 min-w-0 + overflow-hidden；所有文字節點 min-w-0 + break-words，
//     長字串換行不撐爆欄寬 → 不會出現水平捲軸。
//  4. 卡片內標題 28px、英雄／選手名 56px 皆為固定 px，不隨視窗放大。
