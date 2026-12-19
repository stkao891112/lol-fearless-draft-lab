// T1 實作：場次 → SeriesDataset（未驗證；CLI 再 SeriesDatasetSchema.parse）
import type { ProficiencyTier, SeriesDataset } from "../../../src/data/schema.ts";
import type { ChampionTagsFile, IngestOptions, RawGameLine } from "../types.ts";

/** docs/02 §6.1-3：games ≥ 8 且 WR_shrunk ≥ 0.60 → SIGNATURE；games ≥ 3 → COMFORT；其餘 BACKUP */
export function assignTier(wins: number, games: number): ProficiencyTier {
  void wins; void games;
  throw new Error("not implemented");
}

export function aggregateGames(games: RawGameLine[], tags: ChampionTagsFile, opts: IngestOptions): SeriesDataset {
  void games; void tags; void opts;
  throw new Error("not implemented");
}
