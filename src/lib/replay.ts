import type { Alert, GameState, Play, TeamSide } from "./game-types";

// Seeded RNG so a replay is reproducible (same game, same events).
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const ROSTERS: Record<string, string[]> = {
  BOS: ["Tatum", "Brown", "White", "Holiday", "Porziņģis"],
  LAL: ["James", "Davis", "Reaves", "Russell", "Hachimura"],
  DEN: ["Jokić", "Murray", "Porter Jr.", "Gordon", "Braun"],
  GSW: ["Curry", "Green", "Wiggins", "Kuminga", "Podziemski"],
  MIL: ["Antetokounmpo", "Lillard", "Middleton", "Lopez", "Portis"],
  NYK: ["Brunson", "Towns", "Anunoby", "Hart", "Bridges"],
};

export const REPLAY_GAMES = [
  { gameId: "0042300401", home: ["BOS", "Celtics"], away: ["LAL", "Lakers"], seed: 11 },
  { gameId: "0042300402", home: ["DEN", "Nuggets"], away: ["GSW", "Warriors"], seed: 23 },
  { gameId: "0042300403", home: ["NYK", "Knicks"], away: ["MIL", "Bucks"], seed: 37 },
] as const;

const SECONDS_PER_PERIOD = 720;
export const TOTAL_SECONDS = SECONDS_PER_PERIOD * 4;

function fmtClock(remaining: number) {
  const m = Math.floor(remaining / 60);
  const s = remaining % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface Event {
  t: number; // game seconds elapsed
  team: TeamSide;
  kind: Play["kind"];
  player: string;
  points: number;
}

function buildEvents(seed: number, homeAbbr: string, awayAbbr: string): Event[] {
  const r = rng(seed);
  const events: Event[] = [];
  let t = 0;
  while (t < TOTAL_SECONDS) {
    t += 8 + Math.floor(r() * 16);
    if (t >= TOTAL_SECONDS) break;
    const team: TeamSide = r() < 0.5 ? "home" : "away";
    const roster = ROSTERS[team === "home" ? homeAbbr : awayAbbr] ?? ["Player"];
    const player = roster[Math.floor(r() * roster.length)] ?? "Player";
    const roll = r();
    let kind: Play["kind"];
    let points = 0;
    if (roll < 0.17) { kind = "3PT"; points = 3; }
    else if (roll < 0.47) { kind = "2PT"; points = 2; }
    else if (roll < 0.55) { kind = "FT"; points = 1; }
    else if (roll < 0.75) kind = "REB";
    else if (roll < 0.85) kind = "TOV";
    else if (roll < 0.92) kind = "STL";
    else kind = "BLK";
    events.push({ t, team, kind, player, points });
  }
  return events;
}

const VERB: Record<Play["kind"], string> = {
  "3PT": "hits a three-pointer",
  "2PT": "scores a jumper",
  FT: "makes a free throw",
  REB: "grabs the rebound",
  TOV: "turns it over",
  AST: "dishes the assist",
  BLK: "blocks the shot",
  STL: "comes up with the steal",
};

const cache = new Map<string, Event[]>();

/** State of a replayed game after `elapsed` game-seconds. Pure: same input, same output. */
export function replayState(gameIndex: number, elapsed: number): { game: GameState; alerts: Alert[] } {
  const def = REPLAY_GAMES[gameIndex % REPLAY_GAMES.length]!;
  let events = cache.get(def.gameId);
  if (!events) {
    events = buildEvents(def.seed, def.home[0], def.away[0]);
    cache.set(def.gameId, events);
  }
  const clamped = Math.max(0, Math.min(elapsed, TOTAL_SECONDS));
  let home = 0;
  let away = 0;
  let leader: TeamSide | null = null;
  const plays: Play[] = [];
  const alerts: Alert[] = [];
  for (const e of events) {
    if (e.t > clamped) break;
    if (e.team === "home") home += e.points; else away += e.points;
    const period = Math.min(4, Math.floor(e.t / SECONDS_PER_PERIOD) + 1);
    const clock = fmtClock(SECONDS_PER_PERIOD - (e.t % SECONDS_PER_PERIOD));
    const abbr = e.team === "home" ? def.home[0] : def.away[0];
    plays.push({
      id: `${def.gameId}-${e.t}`,
      period,
      clock,
      team: e.team,
      kind: e.kind,
      points: e.points,
      text: `${e.player} (${abbr}) ${VERB[e.kind]}`,
    });
    const now: TeamSide | null = home > away ? "home" : away > home ? "away" : leader;
    if (e.points > 0 && leader && now !== leader) {
      alerts.push({
        id: `${def.gameId}-lc-${e.t}`,
        kind: "LEAD_CHANGE",
        text: `Lead change! ${now === "home" ? def.home[0] : def.away[0]} ahead ${Math.max(home, away)}–${Math.min(home, away)}`,
        at: `Q${period} ${clock}`,
      });
    }
    leader = now;
  }
  const done = clamped >= TOTAL_SECONDS;
  if (done) {
    alerts.push({
      id: `${def.gameId}-final`,
      kind: "FINAL",
      text: `Final: ${def.away[0]} ${away}, ${def.home[0]} ${home}`,
      at: "Final",
    });
  }
  const period = done ? 4 : Math.min(4, Math.floor(clamped / SECONDS_PER_PERIOD) + 1);
  return {
    game: {
      gameId: def.gameId,
      home: { abbr: def.home[0], name: def.home[1], score: home },
      away: { abbr: def.away[0], name: def.away[1], score: away },
      period,
      clock: done ? "0:00" : fmtClock(SECONDS_PER_PERIOD - (clamped % SECONDS_PER_PERIOD)),
      status: done ? "FINAL" : "LIVE",
      plays: plays.reverse().slice(0, 40),
    },
    alerts: alerts.reverse(),
  };
}
