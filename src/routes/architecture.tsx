import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/nba/SiteHeader";

export const Route = createFileRoute("/architecture")({
  head: () => ({
    meta: [
      { title: "AWS Architecture — Courtside" },
      { name: "description", content: "How Courtside streams NBA game events through Kinesis, Lambda, DynamoDB and more." },
      { property: "og:title", content: "AWS Architecture — Courtside" },
      { property: "og:description", content: "How Courtside streams NBA game events through Kinesis, Lambda, DynamoDB and more." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Architecture,
});

const STAGES = [
  { title: "Ingest", items: [
    ["EventBridge", "Scheduled rules trigger the poller during game windows"],
    ["Lambda · Poller", "Pulls live events from nba_api"],
    ["Lambda · Replay", "Streams historical games from S3 at accelerated speed"],
  ]},
  { title: "Stream", items: [
    ["Kinesis Data Streams", "Ingests events from both live and replay paths"],
    ["Kinesis Firehose", "Batches raw events into the S3 archive"],
  ]},
  { title: "Process & Store", items: [
    ["Lambda · Processor", "Updates game state, detects lead changes"],
    ["DynamoDB", "Current score, clock and recent plays (nba_game_state)"],
    ["ElastiCache", "Fast scoreboard reads"],
    ["SNS", "Lead change and milestone alerts"],
  ]},
  { title: "Serve & Analyze", items: [
    ["EC2 Auto Scaling + ALB", "Web tier across Availability Zones in a VPC"],
    ["Route 53", "Domain for the dashboard"],
    ["Athena", "SQL over the S3 history"],
    ["CloudWatch + IAM", "Monitoring, alarms and least-privilege access"],
  ]},
] as const;

function Architecture() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">IT321 · Cloud Computing</p>
        <h1 className="font-display text-4xl font-bold uppercase md:text-5xl">The Pipeline</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">Every shot, rebound and turnover flows through the same path, whether it comes from a live game or a replayed one. The dashboard reads the game state table in DynamoDB.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-4">
          {STAGES.map((s, i) => (
            <section key={s.title} className="rounded-xl border border-border bg-card p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-primary font-display text-sm text-primary-foreground">{i + 1}</span>
                <h2 className="font-display text-lg font-semibold uppercase">{s.title}</h2>
              </div>
              <ul className="space-y-3">
                {s.items.map(([name, desc]) => (
                  <li key={name} className="rounded-lg bg-secondary p-3">
                    <div className="text-sm font-semibold text-accent">{name}</div>
                    <div className="text-sm text-muted-foreground">{desc}</div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <section className="mt-8 rounded-xl border border-border bg-card p-5 text-sm">
          <h2 className="font-display text-lg font-semibold uppercase">DynamoDB item shape the dashboard reads</h2>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-background p-4 text-xs text-muted-foreground">{`{
  "gameId": "0042300401",       // partition key (S)
  "homeAbbr": "BOS", "homeName": "Celtics", "homeScore": 98,
  "awayAbbr": "LAL", "awayName": "Lakers",  "awayScore": 95,
  "period": 4, "clock": "2:31", "status": "LIVE",
  "recentPlays": [ { "id": "...", "period": 4, "clock": "2:31",
                     "team": "home", "kind": "3PT", "points": 3,
                     "text": "Tatum (BOS) hits a three-pointer" } ]
}`}</pre>
        </section>
      </main>
    </div>
  );
}
