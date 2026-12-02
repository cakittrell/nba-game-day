import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { API_URL } from "@/config";
import { DEFAULT_SOURCE, liveAlertsOptions, liveGamesOptions } from "@/lib/live-api";

afterEach(() => vi.unstubAllGlobals());

describe("live backend", () => {
  it("defaults to AWS live", () => expect(DEFAULT_SOURCE).toBe("aws"));
  it("polls games every three seconds", () => expect(liveGamesOptions.refetchInterval).toBe(3000));
  it("polls alerts every five seconds", () => expect(liveAlertsOptions.refetchInterval).toBe(5000));
  it("reads the public games endpoint without credentials and maps the game and all play kinds", async () => {
    const recentPlays = ["2PT", "3PT", "FT", "REB", "TO", "FOUL", "MISS"].map((kind, i) => ({
      id: String(i), period: 4, clock: "2:31", team: "home", kind, points: 0, text: kind,
    }));
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      gameId: "1", homeAbbr: "BOS", homeName: "Celtics", homeScore: 98,
      awayAbbr: "LAL", awayName: "Lakers", awayScore: 95, period: 4,
      clock: "2:31", status: "LIVE", recentPlays,
    }])));
    vi.stubGlobal("fetch", fetchMock);
    const games = await new QueryClient().fetchQuery(liveGamesOptions);
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/games`, { signal: expect.any(AbortSignal), credentials: "omit" });
    expect(games[0]).toEqual({ gameId: "1", home: { abbr: "BOS", name: "Celtics", score: 98 }, away: { abbr: "LAL", name: "Lakers", score: 95 }, period: 4, clock: "2:31", status: "LIVE", plays: recentPlays });
  });
  it("reads SNS alert identifiers, timestamps, labels and messages", async () => {
    const alert = { alertId: "a1", ts: 1796190216300, label: "LEAD CHANGE · Q4 9:20", message: "DEN ahead 89–86" };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([alert])));
    vi.stubGlobal("fetch", fetchMock);
    expect(await new QueryClient().fetchQuery(liveAlertsOptions)).toEqual([alert]);
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/alerts`, { signal: expect.any(AbortSignal), credentials: "omit" });
  });
  it("preserves an empty games list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]")));
    expect(await new QueryClient().fetchQuery(liveGamesOptions)).toEqual([]);
  });
  it("reports failed requests instead of turning them into empty games", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    await expect(new QueryClient().fetchQuery(liveGamesOptions)).rejects.toThrow("games request failed (503)");
  });
});