import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Pause, Play as PlayIcon, RotateCcw, Bell, Radio, Database } from "lucide-react";
import { SiteHeader } from "@/components/nba/SiteHeader";
import { Button } from "@/components/ui/button";
import { REPLAY_GAMES, TOTAL_SECONDS, replayState } from "@/lib/replay";
import { DEFAULT_SOURCE, liveGamesOptions, liveAlertsOptions, type LiveGameState } from "@/lib/live-api";
import type { Alert, GameState } from "@/lib/game-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Courtside — Live NBA Game Day Dashboard" },
      { name: "description", content: "Scores, play-by-play and alerts from live or replayed NBA games, powered by AWS." },
      { property: "og:title", content: "Courtside — Live NBA Game Day Dashboard" },
      { property: "og:description", content: "Scores, play-by-play and alerts from live or replayed NBA games, powered by AWS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const SPEEDS = [1, 10, 30, 60] as const;

function Dashboard() {
  const [source, setSource] = useState<"replay" | "aws">(DEFAULT_SOURCE);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState<number>(30);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!running || source !== "replay") return;
    const id = setInterval(() => setElapsed((e) => Math.min(TOTAL_SECONDS, e + speed)), 1000);
    return () => clearInterval(id);
  }, [running, speed, source]);

  const live = useQuery({
    ...liveGamesOptions,
    enabled: source === "aws",
  });
  const liveAlerts = useQuery({ ...liveAlertsOptions, enabled: source === "aws" });

  const replay = useMemo(
    () => REPLAY_GAMES.map((_, i) => replayState(i, elapsed)),
    [elapsed],
  );

  const games: (GameState | LiveGameState)[] = source === "replay" ? replay.map((r) => r.game) : (live.data ?? []);
  const alerts: Alert[] = source === "replay" ? replay.flatMap((r) => r.alerts).slice(0, 12) : [];
  const game = games[Math.min(selected, Math.max(0, games.length - 1))];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">Game Day</p>
            <h1 className="font-display text-4xl font-bold uppercase md:text-5xl">Tonight's Games</h1>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-card p-1 text-sm">
            <Button variant="ghost" onClick={() => setSource("replay")} className={`flex items-center gap-2 rounded-md px-3 py-1.5 ${source === "replay" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              <RotateCcw className="size-4" /> Replay mode
            </Button>
            <Button variant="ghost" onClick={() => setSource("aws")} className={`flex items-center gap-2 rounded-md px-3 py-1.5 ${source === "aws" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              <Database className="size-4" /> AWS live (DynamoDB)
            </Button>
          </div>
        </div>

        {source === "replay" && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3 text-sm">
            <button onClick={() => setRunning((r) => !r)} className="flex items-center gap-2 rounded-md bg-secondary px-3 py-1.5" aria-label={running ? "Pause replay" : "Play replay"}>
              {running ? <Pause className="size-4" /> : <PlayIcon className="size-4" />}
              {running ? "Pause" : "Play"}
            </button>
            <button onClick={() => setElapsed(0)} className="rounded-md bg-secondary px-3 py-1.5">Restart</button>
            <span className="text-muted-foreground">Speed</span>
            {SPEEDS.map((s) => (
              <button key={s} onClick={() => setSpeed(s)} className={`rounded-md px-2.5 py-1 ${speed === s ? "bg-accent text-accent-foreground" : "bg-secondary"}`}>{s}×</button>
            ))}
            <div className="h-1.5 min-w-32 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary transition-all" style={{ width: `${(elapsed / TOTAL_SECONDS) * 100}%` }} />
            </div>
          </div>
        )}

        {source === "aws" && (live.isError || liveAlerts.isError) && (
          <div role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            Couldn't reach the AWS {live.isError && liveAlerts.isError ? "games and alerts" : live.isError ? "games" : "alerts"} API. Retrying automatically.
          </div>
        )}
        {source === "aws" && live.isLoading && <p className="mb-6 text-sm text-muted-foreground">Reading game state from DynamoDB…</p>}
        {source === "aws" && live.isSuccess && games.length === 0 && <p className="mb-6 text-sm text-muted-foreground">No games streaming yet. Start a replay.</p>}

        <div className="grid gap-4 md:grid-cols-3">
          {games.map((g, i) => (
            <button key={g.gameId} onClick={() => setSelected(i)} className={`rounded-xl border bg-card p-4 text-left transition ${i === selected ? "border-primary shadow-lg shadow-primary/10" : "border-border hover:border-muted-foreground"}`}>
              <div className="mb-3 flex items-center justify-between text-xs">
                <StatusPill g={g} />
                <span className="text-muted-foreground">Q{g.period} · {g.clock}</span>
              </div>
              <ScoreRow abbr={g.away.abbr} name={g.away.name} score={g.away.score} lead={g.away.score > g.home.score} />
              <ScoreRow abbr={g.home.abbr} name={g.home.name} score={g.home.score} lead={g.home.score > g.away.score} />
            </button>
          ))}
        </div>

        {(game || source === "aws") && (
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {game ? <section className="rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border p-4">
                <h2 className="font-display text-xl font-semibold uppercase">{game.away.abbr} @ {game.home.abbr} — Play-by-play</h2>
                <span className="font-display text-2xl tabular-nums">{game.away.score}–{game.home.score}</span>
              </div>
              <ul className="max-h-[480px] divide-y divide-border overflow-y-auto">
                {game.plays.length === 0 && <li className="p-4 text-sm text-muted-foreground">Waiting for tip-off…</li>}
                {game.plays.map((p) => (
                  <li key={p.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="text-xs text-muted-foreground tabular-nums">Q{p.period} {p.clock}</span>
                    <span className="truncate">{p.text}</span>
                    <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${p.points > 0 ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"}`}>{p.points > 0 ? `+${p.points}` : p.kind}</span>
                  </li>
                ))}
              </ul>
            </section> : <div />}
            <section className="rounded-xl border border-border bg-card">
              <div className="flex items-center gap-2 border-b border-border p-4">
                <Bell className="size-4 text-accent" />
                <h2 className="font-display text-xl font-semibold uppercase">Alerts</h2>
                <span className="ml-auto text-xs text-muted-foreground">via SNS</span>
              </div>
              <ul className="space-y-2 p-4">
                {source === "aws" && liveAlerts.isLoading && <li className="text-sm text-muted-foreground">Reading alerts…</li>}
                {(source === "replay" ? alerts.length === 0 : liveAlerts.isSuccess && liveAlerts.data.length === 0) && <li className="text-sm text-muted-foreground">No alerts yet.</li>}
                {source === "aws" && liveAlerts.data?.map((a) => (
                  <li key={a.alertId} className="rounded-lg bg-secondary p-3 text-sm">
                    <div className="text-xs font-semibold text-accent">{a.label}</div>
                    {a.message}
                  </li>
                ))}
                {alerts.map((a) => (
                  <li key={a.id} className="rounded-lg bg-secondary p-3 text-sm">
                    <div className="text-xs font-semibold text-accent">{a.kind.replace("_", " ")} · {a.at}</div>
                    {a.text}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

function StatusPill({ g }: { g: Pick<GameState, "status"> }) {
  if (g.status === "FINAL") return <span className="rounded bg-secondary px-2 py-0.5 font-semibold">FINAL</span>;
  if (g.status === "SCHEDULED") return <span className="rounded bg-secondary px-2 py-0.5 font-semibold">SCHEDULED</span>;
  return <span className="flex items-center gap-1.5 rounded bg-live/20 px-2 py-0.5 font-semibold text-live"><Radio className="size-3" /> LIVE</span>;
}

function ScoreRow({ abbr, name, score, lead }: { abbr: string; name: string; score: number; lead: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center py-1">
      <div className="min-w-0">
        <span className={`font-display text-lg font-semibold ${lead ? "" : "text-muted-foreground"}`}>{abbr}</span>
        <span className="ml-2 truncate text-sm text-muted-foreground">{name}</span>
      </div>
      <span className={`font-display text-3xl tabular-nums ${lead ? "text-foreground" : "text-muted-foreground"}`}>{score}</span>
    </div>
  );
}
