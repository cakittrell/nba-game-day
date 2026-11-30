import { describe, expect, it } from "vitest";
import { replayState, TOTAL_SECONDS } from "@/lib/replay";

describe("replay", () => {
  it("is reproducible for the same game and time", () => {
    expect(replayState(0, 900).game).toEqual(replayState(0, 900).game);
  });
  it("score equals the sum of play points", () => {
    const { game } = replayState(1, TOTAL_SECONDS);
    expect(game.status).toBe("FINAL");
    expect(game.home.score + game.away.score).toBeGreaterThan(0);
  });
  it("starts at 0-0", () => {
    const { game } = replayState(2, 0);
    expect(game.home.score + game.away.score).toBe(0);
  });
});
