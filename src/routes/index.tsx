import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, ArrowRight, BrainCircuit, FileCheck2, Gauge } from "lucide-react";
import heroAsset from "@/assets/fixmyline-home.png.asset.json";
import { Badge, Card, buttonVariants } from "@/components/fx";
import { useAppState } from "@/lib/app-state";
import { lineTones } from "@/lib/line-view";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FixMyLine — know why your internet dropped, in seconds" },
      {
        name: "description",
        content:
          "AI telecom diagnostics by Aether mind (Team #4): live line checks, fact-grounded answers and one-click complaint logging.",
      },
      { property: "og:title", content: "FixMyLine — know why your internet dropped, in seconds" },
      {
        property: "og:description",
        content:
          "AI telecom diagnostics by Aether mind (Team #4): live line checks, fact-grounded answers and one-click complaint logging.",
      },
    ],
  }),
  component: Home,
});

const steps = [
  {
    icon: Activity,
    title: "Live Account & Line Checks",
    text: "Reads your profile, line, router, quota and area status the moment you ask.",
  },
  {
    icon: BrainCircuit,
    title: "Fact-Grounded AI Diagnosis",
    text: "No guessing. Every answer shows the checks it ran and the data behind it.",
  },
  {
    icon: FileCheck2,
    title: "One-Click Complaint Logging",
    text: "Skip the hold queue: send a ready-made summary and get a ticket ID instantly.",
  },
];

function Home() {
  const { line, scenario } = useAppState();
  const tones = lineTones(line);

  return (
    <div className="space-y-6">
      <section className="relative flex min-h-[480px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card md:block">
        <img
          src={heroAsset.url}
          alt="A laptop showing FixMyLine beside a router and connected home devices"
          className="order-2 h-auto w-full md:absolute md:inset-0 md:h-full md:object-contain md:object-right"
        />
        <div className="hero-glass-stacked order-1 flex flex-col justify-center p-6 sm:p-8 md:hero-glass md:absolute md:inset-y-0 md:left-0 md:w-1/2 md:p-10 lg:p-12">
          <span className="inline-flex w-fit items-center rounded-full border border-primary/50 bg-primary/15 px-3 py-1 font-mono text-[11px] font-medium tracking-wider text-primary">
            AI TELECOM DIAGNOSTICS · AETHER MIND (TEAM #4)
          </span>
          <h1 className="mt-5 text-5xl font-extrabold text-foreground sm:text-6xl">
            FixMyLine<span className="text-primary">.</span>
          </h1>
          <p className="mt-4 max-w-md text-base text-foreground/85 sm:text-lg">
            Know why your internet dropped or slowed down in seconds—apply verified fixes or log a
            support ticket with zero hold time.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/diagnosis" className={buttonVariants({ size: "lg" })}>
              Start Smart Diagnosis <ArrowRight />
            </Link>
            <Link to="/my-line" className={buttonVariants({ variant: "glass", size: "lg" })}>
              View My Line Status
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="Current connection" className="rounded-2xl border border-border bg-card/80 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
              <Gauge className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">{line.subscriber.name}</p>
              <p className="text-xs text-muted-foreground">
                {line.subscriber.connectionType} · {line.subscriber.region}
              </p>
            </div>
          </div>
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <Badge tone={tones.line}>Line {line.line.status}</Badge>
            <Badge tone={tones.router}>Router {line.line.routerStatus}</Badge>
            <Badge tone={tones.quota}>
              {line.quota.remainingGb} GB left{line.quota.speedCapped ? " · speed capped" : ""}
            </Badge>
            <Badge tone={tones.area}>
              Area {line.area.status === "Normal" ? "normal" : line.area.status.toLowerCase()}
            </Badge>
          </div>
          <Link
            to="/simulator"
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
          >
            Demo state: {scenario.title}
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-bold">How It Works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <Card key={s.title} className={cn("transition-colors hover:border-primary/50")}>
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary">
                  <s.icon className="size-5" />
                </span>
                <span className="font-mono text-sm text-muted-foreground">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
