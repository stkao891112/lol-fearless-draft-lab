import { describe, expect, it } from "vitest";
import demo from "../data/demo-bo5-game4.json";
import { SeriesDatasetSchema } from "../data/schema";
import { buildDefaultOverrides, buildTeamContext } from "./context";
import { bottleneckPlayer } from "./bottleneck";

const dataset = SeriesDatasetSchema.parse(demo);
const ov = buildDefaultOverrides(dataset);

describe("§3.4 Bottleneck Player", () => {
  it("我方 Protect target = Bastion（R_eff 1.85）", () => {
    expect(bottleneckPlayer(buildTeamContext(dataset, "BLUE", ov))).toBe("smb-top");
  });
  it("對手 Bottleneck Spotlight = Marrow（R_eff 1.45）", () => {
    expect(bottleneckPlayer(buildTeamContext(dataset, "RED", ov))).toBe("apx-sup");
  });
  it("R_eff 同分時依位置順序：Bastion 補一隻 SIGNATURE 後，Vale／Halden 同為 2.10、各 2 隻可靠英雄 → BOT 先", () => {
    const blue = buildTeamContext(dataset, "BLUE", ov);
    const bastion = blue.entries.find(e => e.playerId === "smb-top");
    if (!bastion) throw new Error("fixture");
    const ctx = { ...blue, entries: [...blue.entries, { ...bastion, championId: "KSante", tier: "SIGNATURE" as const, weight: 1 }] };
    expect(bottleneckPlayer(ctx)).toBe("smb-bot");
  });
  it("R_eff 同分時 SIGNATURE+COMFORT 少者優先：把 Halden 的 Nami 改成 3 隻 BACKUP 湊 2.10 → Halden", () => {
    const blue = buildTeamContext(dataset, "BLUE", ov);
    const bastion = blue.entries.find(e => e.playerId === "smb-top");
    const nami = blue.entries.find(e => e.championId === "Nami");
    if (!bastion || !nami) throw new Error("fixture");
    const fakeBak = (id: string, w: number) => ({ ...nami, championId: id, tier: "BACKUP" as const, weight: w });
    const entries = [
      ...blue.entries.filter(e => e.championId !== "Nami"),
      { ...bastion, championId: "KSante", tier: "SIGNATURE" as const, weight: 1 },
      fakeBak("Braum", 0.35), fakeBak("Rakan", 0.4),
    ];
    // Halden：Thresh 1 + Poppy 0.35 + 0.35 + 0.4 = 2.10，可靠英雄 1 隻；Vale 2.10，可靠 2 隻
    expect(bottleneckPlayer({ ...blue, entries })).toBe("smb-sup");
  });
});
