import { createServerFn } from "@tanstack/react-start";
import { scanGameState } from "./aws.server";

export const getLiveGames = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return await scanGameState();
  } catch (e) {
    console.error("getLiveGames failed", e);
    return { games: [], error: "AWS unavailable" };
  }
});
