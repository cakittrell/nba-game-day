export type TeamSide = "home" | "away";

export interface Team {
  abbr: string;
  name: string;
  score: number;
}

export interface Play {
  id: string;
  period: number;
  clock: string;
  team: TeamSide;
  kind: "3PT" | "2PT" | "FT" | "REB" | "TOV" | "AST" | "BLK" | "STL";
  text: string;
  points: number;
}

export interface Alert {
  id: string;
  kind: "LEAD_CHANGE" | "RUN" | "FINAL";
  text: string;
  at: string;
}

export interface GameState {
  gameId: string;
  home: Team;
  away: Team;
  period: number;
  clock: string;
  status: "LIVE" | "FINAL" | "SCHEDULED";
  plays: Play[];
}
