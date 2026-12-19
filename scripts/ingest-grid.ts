// 用法：npx tsx scripts/ingest-grid.ts <input: .jsonl | .jsonl.zst | 資料夾> <output.json>
//       --team-a <id> --team-b <id> [--since YYYY-MM-DD] [--format BO5|BO3] [--series-id id]
// docs/02 §6.1：只輸出聚合摘要，丟棄時間軸、座標、經濟、逐事件序列。
import { readFileSync, writeFileSync } from "node:fs";
import { SeriesDatasetSchema, SeriesFormatSchema } from "../src/data/schema.ts";
import { aggregateGames } from "./lib/ingest/aggregate.ts";
import { parseGameLine } from "./lib/ingest/parse.ts";
import { readLines } from "./lib/ingest/read.ts";
import type { ChampionTagsFile, RawGameLine } from "./lib/types.ts";

const USAGE = "Usage: npx tsx scripts/ingest-grid.ts <input> <output.json> --team-a <id> --team-b <id> [--since YYYY-MM-DD] [--format BO5|BO3] [--series-id id]";

function fail(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

async function main() {
  const args = process.argv.slice(2);
  const positional: string[] = [];
  const flags = new Map<string, string>();
  const KNOWN = new Set(["--team-a", "--team-b", "--since", "--format", "--series-id"]);
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      const name = eq >= 0 ? a.slice(0, eq) : a;
      if (!KNOWN.has(name)) fail(`unknown option ${name}\n${USAGE}`);
      const v = eq >= 0 ? a.slice(eq + 1) : args[++i];
      if (v === undefined || v === "" || v.startsWith("--")) fail(`missing value for ${name}\n${USAGE}`);
      flags.set(name, v);
    } else positional.push(a);
  }
  if (positional.length > 2) fail(`unexpected argument ${positional[2]}\n${USAGE}`);
  const [input, output] = positional;
  const teamA = flags.get("--team-a");
  const teamB = flags.get("--team-b");
  if (input === undefined || output === undefined || teamA === undefined || teamB === undefined) fail(USAGE);
  const since = flags.get("--since");
  if (since !== undefined && !(/^\d{4}-\d{2}-\d{2}$/.test(since) && new Date(`${since}T00:00:00Z`).toISOString().startsWith(since)))
    fail("--since must be a real date YYYY-MM-DD");
  const format = SeriesFormatSchema.safeParse(flags.get("--format") ?? "BO5");
  if (!format.success) fail("--format must be BO5 or BO3");

  const games: RawGameLine[] = [];
  for await (const { file, lineNo, line } of readLines(input)) {
    try {
      const g = parseGameLine(line, lineNo);
      if (g !== null) games.push(g);
    } catch (e) {
      fail(`${file} ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const tags: ChampionTagsFile = JSON.parse(readFileSync(new URL("../src/data/champion-tags.json", import.meta.url), "utf8"));
  const dataset = aggregateGames(games, tags, {
    teamA, teamB, format: format.data,
    seriesId: flags.get("--series-id") ?? `grid-${teamA}-vs-${teamB}`,
    generatedAt: new Date().toISOString(),
    ...(since === undefined ? {} : { since }),
  });

  const parsed = SeriesDatasetSchema.safeParse(dataset);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) console.error(`✖ ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    process.exit(1);
  }
  writeFileSync(output, JSON.stringify(parsed.data, null, 2) + "\n");
  console.log(`✔ ${games.length} lines parsed → ${output}`);
}

main().catch((e: unknown) => fail(e instanceof Error ? e.message : String(e)));
