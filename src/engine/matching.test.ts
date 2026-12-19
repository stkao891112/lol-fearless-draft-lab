import { describe, it, expect } from "vitest";
import demoJson from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema } from "../data/schema";
import type { ProficiencyTier, Role } from "../data/schema";
import { buildTeamContext, resolveOverrides, availableChampionIds } from "./context";
import type { PoolEntry, TeamContext } from "./context";
import { hasFlexContention, maxMatching } from "./matching";

const dataset = SeriesDatasetSchema.parse(demoJson);
const overrides = resolveOverrides(dataset, undefined);
const blue = buildTeamContext(dataset, "BLUE", overrides);
const red = buildTeamContext(dataset, "RED", overrides);

describe("maxMatching — Demo 資料（§3.4 跨位防呆 ②）", () => {
  it("我方 MM = 5、unmatchedRoles = []", () => {
    expect(maxMatching(blue)).toEqual({ size: 5, unmatchedRoles: [] });
  });

  it("對手 MM = 5、unmatchedRoles = []", () => {
    expect(maxMatching(red)).toEqual({ size: 5, unmatchedRoles: [] });
  });

  it("Demo 雙方所有英雄 flexContention = false", () => {
    for (const ctx of [blue, red]) {
      for (const id of availableChampionIds(ctx)) {
        expect(hasFlexContention(ctx, id)).toBe(false);
      }
    }
  });
});

// ── §3.8.6 二分圖人工測資 ────────────────────────────────

const TIER_WEIGHT: Record<ProficiencyTier, number> = { SIGNATURE: 1.0, COMFORT: 0.75, BACKUP: 0.35 };

function entry(playerId: string, role: Role, championId: string, tier: ProficiencyTier): PoolEntry {
  return {
    playerId, handle: playerId, role, championId,
    baseTier: tier, tier, weight: TIER_WEIGHT[tier],
    wins: 5, games: 10, counterValue: 0.5,
  };
}

/** TOP 與 MID 唯一的 COMFORT 以上英雄都是同一隻 X；其他位置各有自己的 SIGNATURE */
const manualCtx: TeamContext = {
  side: "BLUE",
  team: {
    id: "manual", name: "Manual", tag: "MAN", side: "BLUE",
    players: [
      { id: "m-top", handle: "Top", role: "TOP", pool: [] },
      { id: "m-jgl", handle: "Jgl", role: "JGL", pool: [] },
      { id: "m-mid", handle: "Mid", role: "MID", pool: [] },
      { id: "m-bot", handle: "Bot", role: "BOT", pool: [] },
      { id: "m-sup", handle: "Sup", role: "SUP", pool: [] },
    ],
  },
  meta: new Map(),
  overrides: {},
  entries: [
    entry("m-top", "TOP", "X", "COMFORT"),
    entry("m-top", "TOP", "TopBackup", "BACKUP"),
    entry("m-jgl", "JGL", "JglAce", "SIGNATURE"),
    entry("m-mid", "MID", "X", "COMFORT"),
    entry("m-mid", "MID", "MidBackup", "BACKUP"),
    entry("m-bot", "BOT", "BotAce", "SIGNATURE"),
    entry("m-sup", "SUP", "SupAce", "SIGNATURE"),
  ],
};

describe("maxMatching — §3.8.6 人工測資", () => {
  it("MM = 4、ROLE GAP 一個位置", () => {
    const result = maxMatching(manualCtx);
    expect(result.size).toBe(4);
    expect(result.unmatchedRoles).toHaveLength(1);
    expect(result.unmatchedRoles).toEqual(["MID"]);
  });

  it("X 的 flexContention = true", () => {
    expect(hasFlexContention(manualCtx, "X")).toBe(true);
  });

  it("單一持有者的英雄 flexContention = false", () => {
    expect(hasFlexContention(manualCtx, "JglAce")).toBe(false);
  });

  it("unmatchedRoles 依 ROLE_ORDER 排序", () => {
    // 移除 JglAce 與 BotAce 後，未匹配位置應為 JGL、BOT（依順序）
    const stripped: TeamContext = {
      ...manualCtx,
      entries: manualCtx.entries.filter(e => e.championId !== "JglAce" && e.championId !== "BotAce"),
    };
    // 只剩 TOP/MID 共用的 X 與 SUP 的 SupAce → 最多匹配 2 個位置
    const result = maxMatching(stripped);
    expect(result.size).toBe(2);
    expect(result.unmatchedRoles).toEqual(["JGL", "MID", "BOT"]);
  });
});
