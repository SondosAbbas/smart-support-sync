import { createFileRoute, Link } from "@tanstack/react-router";
import { Gauge, MapPin, Router, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Card, PageHeader, Stat, buttonVariants } from "@/components/fx";
import { useAppState } from "@/lib/app-state";
import { lineTones } from "@/lib/line-view";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/my-line")({
  head: () => ({
    meta: [
      { title: "My Line — FixMyLine" },
      {
        name: "description",
        content: "Your subscriber profile, live line and router readings, data quota and regional network status.",
      },
      { property: "og:title", content: "My Line — FixMyLine" },
      {
        property: "og:description",
        content: "Your subscriber profile, live line and router readings, data quota and regional network status.",
      },
    ],
  }),
  component: MyLine,
});

function CardTitle({ icon, children, badge }: { icon: ReactNode; children: ReactNode; badge?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary [&_svg]:size-5">
          {icon}
        </span>
        <h2 className="text-lg font-semibold">{children}</h2>
      </div>
      {badge}
    </div>
  );
}

function MyLine() {
  const { line: s } = useAppState();
  const t = lineTones(s);
  const usedPct = Math.round(((s.quota.totalGb - s.quota.remainingGb) / s.quota.totalGb) * 100);

  return (
    <div>
      <PageHeader
        eyebrow="Live account view"
        title="My Line"
        aside={
          <Link to="/diagnosis" className={buttonVariants({ size: "md" })}>
            Diagnose this line
          </Link>
        }
      >
        Everything the assistant can see about your connection, exactly as it reads it.
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle icon={<UserRound />}>Subscriber Profile</CardTitle>
          <Stat label="Name" value={s.subscriber.name} />
          <Stat label="Subscriber ID" value={<span className="font-mono">{s.subscriber.id}</span>} />
          <Stat label="Region" value={s.subscriber.region} />
          <Stat label="Connection type" value={s.subscriber.connectionType} />
          <Stat label="Plan" value={s.subscriber.plan} />
        </Card>

        <Card>
          <CardTitle icon={<Router />} badge={<Badge tone={t.line}>{s.line.status}</Badge>}>
            Line & Router Telemetry
          </CardTitle>
          <Stat label="Line status" value={s.line.status} tone={t.line} />
          <Stat label={`Router (${s.line.routerModel})`} value={s.line.routerStatus} tone={t.router} />
          <Stat label="Session" value={s.line.session} />
          <Stat
            label="Packet loss / latency"
            value={
              s.line.packetLossPct === null || s.line.latencyMs === null
                ? "No signal"
                : `${s.line.packetLossPct}% / ${s.line.latencyMs} ms`
            }
            tone={s.line.packetLossPct === null ? "danger" : s.line.packetLossPct > 5 ? "warn" : undefined}
          />
          <Stat label="Download / upload" value={`${s.line.downloadMbps} / ${s.line.uploadMbps} Mbps`} />
          {s.line.faultDetail && <Stat label="Router fault" value={s.line.faultDetail} tone="danger" />}
        </Card>

        <Card>
          <CardTitle
            icon={<Gauge />}
            badge={<Badge tone={t.quota}>{s.quota.speedCapped ? "Speed capped" : "Full speed"}</Badge>}
          >
            Data Quota & Speed Cap
          </CardTitle>
          <div className="flex items-end justify-between">
            <p className="font-display text-4xl font-bold">
              {s.quota.remainingGb}
              <span className="ml-1 text-lg font-semibold text-muted-foreground">GB left</span>
            </p>
            <p className="text-sm text-muted-foreground">of {s.quota.totalGb} GB</p>
          </div>
          <div
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-valuenow={usedPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Data used"
          >
            <div
              className={cn("h-full rounded-full transition-all duration-500", s.quota.speedCapped ? "bg-warning" : "bg-primary")}
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className="mb-2 mt-2 text-xs text-muted-foreground">{usedPct}% used</p>
          <Stat
            label="Current speed limit"
            value={`${s.quota.speedCapped ? s.quota.cappedSpeedMbps : s.quota.planSpeedMbps} Mbps`}
            tone={s.quota.speedCapped ? "warn" : undefined}
          />
          <Stat label="Quota renews" value={s.quota.renewsOn} />
        </Card>

        <Card>
          <CardTitle
            icon={<MapPin />}
            badge={<Badge tone={t.area}>{s.area.status === "Normal" ? "All clear" : s.area.status}</Badge>}
          >
            Regional Network Status
          </CardTitle>
          <Stat label="Region" value={s.subscriber.region} />
          <Stat label="Status" value={s.area.status} tone={t.area} />
          <Stat label="Details" value={s.area.detail} />
          <Stat label="Expected back" value={s.area.eta ?? "—"} />
        </Card>
      </div>
    </div>
  );
}
