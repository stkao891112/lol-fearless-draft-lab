// 解析一行 JSONL → RawGameLine（只保留合約欄位，其餘丟棄）
import { RoleSchema } from "../../../src/data/schema.ts";
import type { RawGameLine, RawPlayerLine, RawTeamLine } from "../types.ts";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function str(o: Obj, k: string, where: string): string {
  const v = o[k];
  if (typeof v !== "string" || v.length === 0) throw new Error(`${where}.${k} must be a non-empty string`);
  return v;
}

function player(v: unknown, where: string): RawPlayerLine {
  if (!isObj(v)) throw new Error(`${where} must be an object`);
  const role = RoleSchema.safeParse(v.role);
  if (!role.success) throw new Error(`${where}.role invalid: ${String(v.role)}`);
  return { id: str(v, "id", where), handle: str(v, "handle", where), role: role.data, championId: str(v, "championId", where) };
}

function team(v: unknown, where: string): RawTeamLine {
  if (!isObj(v)) throw new Error(`${where} must be an object`);
  if (typeof v.won !== "boolean") throw new Error(`${where}.won must be boolean`);
  if (!Array.isArray(v.players) || v.players.length !== 5) throw new Error(`${where}.players must have 5 entries`);
  if (!Array.isArray(v.bans) || v.bans.some((b) => typeof b !== "string")) throw new Error(`${where}.bans must be string[]`);
  return {
    id: str(v, "id", where), name: str(v, "name", where), tag: str(v, "tag", where), won: v.won,
    players: v.players.map((p, i) => player(p, `${where}.players[${i}]`)),
    bans: v.bans.map(String),
  };
}

/** 空白行回傳 null；JSON 壞掉或缺必要欄位 → throw Error(`line ${lineNo}: ...`) */
export function parseGameLine(line: string, lineNo: number): RawGameLine | null {
  if (line.trim() === "") return null;
  try {
    const v: unknown = JSON.parse(line);
    if (!isObj(v)) throw new Error("line is not a JSON object");
    const n = v.gameNumber;
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 5) throw new Error("gameNumber must be integer 1-5");
    const rawStart = str(v, "startedAt", "game");
    // 只接受 ISO 8601（YYYY-MM-DDThh:mm…），並正規化為 UTC，讓 since 過濾與排序可用字串比較
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(rawStart) || Number.isNaN(Date.parse(rawStart)))
      throw new Error(`startedAt must be ISO 8601 datetime: ${rawStart}`);
    const startedAt = new Date(rawStart).toISOString();
    if (!Array.isArray(v.teams) || v.teams.length !== 2) throw new Error("teams must have 2 entries");
    return {
      seriesId: str(v, "seriesId", "game"), gameNumber: n, startedAt,
      teams: [team(v.teams[0], "teams[0]"), team(v.teams[1], "teams[1]")],
    };
  } catch (e) {
    throw new Error(`line ${lineNo}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
