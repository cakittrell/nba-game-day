import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { API_URL } from "@/config";
import type { GameState } from "./game-types";

export const DEFAULT_SOURCE = "aws" as const;

const playSchema = z.object({
  id: z.string(), period: z.number(), clock: z.string(),
  team: z.enum(["home", "away"]),
  kind: z.enum(["2PT", "3PT", "FT", "REB", "TO", "FOUL", "MISS"]),
  points: z.number(), text: z.string(),
});
const gameSchema = z.object({
  gameId: z.string(), homeAbbr: z.string(), homeName: z.string(), homeScore: z.number(),
  awayAbbr: z.string(), awayName: z.string(), awayScore: z.number(),
  period: z.number(), clock: z.string(), status: z.enum(["LIVE", "FINAL", "SCHEDULED"]),
  recentPlays: z.array(playSchema),
});
const alertSchema = z.object({
  alertId: z.string(), ts: z.union([z.number(), z.string()]), label: z.string(), message: z.string(),
});
export type LiveAlert = z.infer<typeof alertSchema>;
export type LiveGameState = Omit<GameState, "plays"> & { plays: z.infer<typeof playSchema>[] };

async function readList(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${API_URL}/${path}`, { signal, credentials: "omit" });
  if (!response.ok) throw new Error(`${path} request failed (${response.status})`);
  return response.json();
}

export const liveGamesOptions = queryOptions({
  queryKey: ["live-games"],
  queryFn: async ({ signal }): Promise<LiveGameState[]> => {
    const games = z.array(gameSchema).parse(await readList("games", signal));
    return games.map((g) => ({
      gameId: g.gameId,
      home: { abbr: g.homeAbbr, name: g.homeName, score: g.homeScore },
      away: { abbr: g.awayAbbr, name: g.awayName, score: g.awayScore },
      period: g.period, clock: g.clock, status: g.status, plays: g.recentPlays,
    }));
  },
  refetchInterval: 3000,
  retry: false,
});

export const liveAlertsOptions = queryOptions({
  queryKey: ["live-alerts"],
  queryFn: async ({ signal }) => z.array(alertSchema).parse(await readList("alerts", signal)),
  refetchInterval: 5000,
  retry: false,
});