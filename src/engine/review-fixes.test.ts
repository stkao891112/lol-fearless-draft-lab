// Block 02 審查（DeepSeek R1／Neon R2）修正的回歸測試｜主管補測
import { describe, expect, it } from "vitest";
import demoJson from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema } from "../data/schema";
import { buildTeamContext, resolveOverrides } from "./context";
import { evaluateSeries } from "./evaluateSeries";
import { maxMatching } from "./matching";

const dataset = SeriesDatasetSchema.parse(demoJson);

describe("R1#1 MUST_BAN 與殘留 BAN_BAIT", () => {
  it("LeeSin 同時有 MUST_BAN 與 BAN_BAIT → 釘選 #1、不進 Bait Watch", () => {
    const r = evaluateSeries(dataset, "2:1", { RED: { LeeSin: { status: "MUST_BAN", tags: ["BAN_BAIT"] } } });
    expect(r.banList[0]).toEqual({ championId: "LeeSin", rank: 1, pinned: true });
    expect(r.baitWatch).toEqual([]);
  });
});

describe("R1#4／#5 schema 防呆", () => {
  it("ourTeam 與 opponent 陣營顛倒 → Zod 拒絕", () => {
    const bad = structuredClone(demoJson) as { ourTeam: { side: string }; opponent: { side: string } };
    bad.ourTeam.side = "RED"; bad.opponent.side = "BLUE";
    expect(SeriesDatasetSchema.safeParse(bad).success).toBe(false);
  });
  it("primaryTags 有重複元素 → Zod 拒絕", () => {
    const bad = structuredClone(demoJson) as { champions: { primaryTags: string[] }[] };
    const first = bad.champions[0];
    if (!first) throw new Error("Demo 無英雄");
    first.primaryTags = [first.primaryTags[0] ?? "ENGAGE", first.primaryTags[0] ?? "ENGAGE"];
    expect(SeriesDatasetSchema.safeParse(bad).success).toBe(false);
  });
});

describe("R1#6 matching 與資料陣列順序無關", () => {
  it("把 players 陣列反轉，MM 與 ROLE GAP 結果不變", () => {
    const ctx = buildTeamContext(dataset, "BLUE", resolveOverrides(dataset, undefined));
    const reversed = { ...ctx, team: { ...ctx.team, players: [...ctx.team.players].reverse() } };
    expect(maxMatching(reversed)).toEqual(maxMatching(ctx));
  });
});

describe("R1#3 排序決定性", () => {
  it("同樣輸入兩次呼叫，清單順序完全一致", () => {
    const a = evaluateSeries(dataset, "2:1");
    const b = evaluateSeries(dataset, "2:1");
    expect(a.ourChampions.map(c => c.championId)).toEqual(b.ourChampions.map(c => c.championId));
    expect(a.oppChampions.map(c => c.championId)).toEqual(b.oppChampions.map(c => c.championId));
  });
});
