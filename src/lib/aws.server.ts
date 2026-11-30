import type { GameState } from "./game-types";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/aws";

type AttrValue = { S?: string; N?: string; L?: AttrValue[]; M?: Record<string, AttrValue> };

function plain(v: AttrValue | undefined): unknown {
  if (!v) return undefined;
  if (v.S !== undefined) return v.S;
  if (v.N !== undefined) return Number(v.N);
  if (v.L) return v.L.map(plain);
  if (v.M) return Object.fromEntries(Object.entries(v.M).map(([k, x]) => [k, plain(x)]));
  return undefined;
}

/** Scans the DynamoDB game-state table written by the stream-processor Lambda. */
export async function scanGameState(): Promise<{ games: GameState[]; error?: string }> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const awsKey = process.env["AWS_API_KEY"];
  if (!lovableKey || !awsKey) return { games: [], error: "not_connected" };
  const table = process.env["DDB_GAME_TABLE"] ?? "nba_game_state";

  const res = await fetch(`${GATEWAY_URL}/dynamodb/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": awsKey,
      "X-Amz-Target": "DynamoDB_20120810.Scan",
      "Content-Type": "application/x-amz-json-1.0",
    },
    body: JSON.stringify({ TableName: table, Limit: 25 }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`DynamoDB scan failed [${res.status}] ${res.headers.get("x-amzn-requestid") ?? ""}: ${body}`);
    return { games: [], error: `DynamoDB request failed (${res.status})` };
  }
  const json = (await res.json()) as { Items?: Record<string, AttrValue>[] };
  const games: GameState[] = (json.Items ?? []).map((item) => {
    const g = (k: string) => plain(item[k]);
    return {
      gameId: String(g("gameId") ?? ""),
      home: { abbr: String(g("homeAbbr") ?? "HOME"), name: String(g("homeName") ?? ""), score: Number(g("homeScore") ?? 0) },
      away: { abbr: String(g("awayAbbr") ?? "AWAY"), name: String(g("awayName") ?? ""), score: Number(g("awayScore") ?? 0) },
      period: Number(g("period") ?? 1),
      clock: String(g("clock") ?? "12:00"),
      status: (String(g("status") ?? "LIVE") as GameState["status"]),
      plays: Array.isArray(g("recentPlays")) ? (g("recentPlays") as GameState["plays"]) : [],
    };
  });
  return { games };
}
