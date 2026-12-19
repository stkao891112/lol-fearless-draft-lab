// Block 05 T0：Function Matrix hover 預覽（docs/02 §5.2「Ban 排行列滑過 → 預覽 Ban 掉後的 APX 數值」）。
// EvidenceCard.coverage 只含該英雄相關的功能，矩陣需要全部 8 列，所以另外提供這個純函式。
import type { OverrideMap, SeriesDataset } from "../data/schema";
import { buildTeamContext, resolveOverrides, withoutChampion } from "./context";
import { coverage, coverageBands } from "./coverage";
import type { BandMap, CoverageMap } from "./types";

export interface BanPreview { coverage: CoverageMap; bands: BandMap }

/** 對手（RED）Ban 掉 championId 後的 8 項功能覆蓋值與燈號；不改動輸入 */
export function previewRedAfterBan(
  dataset: SeriesDataset, overrides: Partial<OverrideMap> | undefined, championId: string,
): BanPreview {
  const ctx = buildTeamContext(dataset, "RED", resolveOverrides(dataset, overrides));
  const cov = coverage(withoutChampion(ctx, championId));
  return { coverage: cov, bands: coverageBands(cov) };
}
