import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, FlaskConical } from "lucide-react";
import { Badge, Button, Card, PageHeader } from "@/components/fx";
import { useAppState } from "@/lib/app-state";
import { SCENARIOS, SCENARIO_ORDER, factsLine } from "@/lib/fixmyline";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/simulator")({
  head: () => ({
    meta: [
      { title: "Simulator — FixMyLine" },
      {
        name: "description",
        content: "Switch between five realistic connection scenarios and watch FixMyLine respond live.",
      },
      { property: "og:title", content: "Simulator — FixMyLine" },
      {
        property: "og:description",
        content: "Switch between five realistic connection scenarios and watch FixMyLine respond live.",
      },
    ],
  }),
  component: Simulator,
});

function Simulator() {
  const { scenario, setScenario } = useAppState();
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader eyebrow="Live demo controls" title="Simulator">
        Pick a scenario. My Line and Smart Diagnosis update instantly with the same data.
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SCENARIO_ORDER.map((id, i) => {
          const sc = SCENARIOS[id];
          const active = scenario.id === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setScenario(id)}
              aria-pressed={active}
              className={cn(
                "rounded-2xl border bg-card/80 p-5 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "border-primary bg-primary/10 shadow-glow" : "border-border hover:border-primary/50",
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm text-muted-foreground">0{i + 1}</span>
                {active ? (
                  <Badge tone="info" dot={false}>
                    <Check className="size-3" /> Active
                  </Badge>
                ) : (
                  <Badge tone={sc.tone}>{sc.state.line.status}</Badge>
                )}
              </div>
              <h2 className="mt-3 text-lg font-semibold">{sc.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{sc.blurb}</p>
            </button>
          );
        })}
      </div>

      <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 border-primary/30">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">Now active</p>
          <h2 className="mt-1 text-xl font-bold">{scenario.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{factsLine(scenario.state)}</p>
          <p className="mt-2 text-sm">
            Test question: <span className="text-foreground/80">“{scenario.testPrompt}”</span>
          </p>
        </div>
        <Button
          size="lg"
          onClick={() => navigate({ to: "/diagnosis" })}
        >
          <FlaskConical /> Test This Scenario in Smart Diagnosis
        </Button>
      </Card>
    </div>
  );
}
