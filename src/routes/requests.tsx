import { createFileRoute } from "@tanstack/react-router";
import { ClipboardCheck, Mail, MessageCircle, Phone, ShieldCheck, Ticket as TicketIcon, Wrench } from "lucide-react";
import { Badge, Button, Card, PageHeader } from "@/components/fx";
import { cn } from "@/lib/utils";
import { useAppState } from "@/lib/app-state";
import { SUPPORT_CONTACT, type Activity, type TicketStatus, type Tone } from "@/lib/fixmyline";

export const Route = createFileRoute("/requests")({
  head: () => ({
    meta: [
      { title: "My Requests & Fixes — FixMyLine" },
      {
        name: "description",
        content: "Track the complaints you sent to support, the checks you ran, and what happens next.",
      },
      { property: "og:title", content: "My Requests & Fixes — FixMyLine" },
      {
        property: "og:description",
        content: "Track the complaints you sent to support, the checks you ran, and what happens next.",
      },
    ],
  }),
  component: Requests,
});

const statusTone: Record<TicketStatus, Tone> = {
  "Under Review": "warn",
  "Escalated to Support": "info",
  "Pending Review": "warn",
  "Forwarded to Operations": "info",
  Resolved: "ok",
};

const PROGRESS = ["Submitted", "In review", "With operations", "Resolved"] as const;
const progressStep: Record<TicketStatus, number> = {
  "Pending Review": 1,
  "Under Review": 1,
  "Escalated to Support": 2,
  "Forwarded to Operations": 2,
  Resolved: 3,
};

const kindIcon: Record<Activity["kind"], typeof Wrench> = {
  check: ClipboardCheck,
  ticket: TicketIcon,
  fix: Wrench,
};

function Requests() {
  const { tickets, activity, cancelTicket } = useAppState();
  const open = tickets.find((t) => t.status !== "Resolved");

  return (
    <div>
      <PageHeader eyebrow="Your history" title="My Requests & Fixes">
        What you sent to support, what was checked, and what happens next.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <h2 className="mb-3 text-lg font-semibold">Submitted Complaints</h2>
          <div className="space-y-3">
            {tickets.length === 0 && (
              <Card><p className="text-sm text-muted-foreground">No active requests.</p></Card>
            )}
            {tickets.map((t) => (
              <Card key={t.id} className="animate-rise">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-base font-medium text-primary">{t.id}</span>
                    <span className="text-xs text-muted-foreground">{t.date}</span>
                  </div>
                  <Badge tone={statusTone[t.status]}>{t.status}</Badge>
                </div>
                {t.subscriber && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t.subscriber.name} · <span className="font-mono">{t.subscriber.id}</span>
                  </p>
                )}
                <p className="mt-3 text-sm font-medium">{t.summary[0]}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t.summary[1]}</p>
                <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label={`Progress for ${t.id}`}>
                  {PROGRESS.map((label, i) => (
                    <li key={label} className="min-w-0">
                      <span className={cn("block h-1.5 rounded-full", i <= progressStep[t.status] ? "bg-primary" : "bg-border")} />
                      <span className={cn("mt-1 block truncate text-[11px]", i <= progressStep[t.status] ? "text-foreground" : "text-muted-foreground")}>{label}</span>
                    </li>
                  ))}
                </ol>
                {t.status !== "Resolved" && (
                  <div className="mt-3 flex justify-end">
                    <Button size="sm" variant="ghost" onClick={() => cancelTicket(t.id)} aria-label={`Cancel ticket ${t.id}`}>
                      Cancel ticket
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </section>

        <section className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-semibold">Applied Checks & Actions</h2>
          <Card>
            <ol className="space-y-4">
              {activity.map((a) => {
                const Icon = kindIcon[a.kind];
                return (
                  <li key={a.id} className="flex gap-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium">{a.text}</p>
                      <p className="text-xs text-muted-foreground">{a.date}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        </section>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Next Step & Support Boundaries</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <h3 className="font-semibold">When you'll hear back</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {open
                ? `Support follows up on ${open.id} within 24 hours by SMS. You don't need to call.`
                : "You have no open complaints. New ones are answered within 24 hours by SMS."}{" "}
              If it's urgent, use a channel below and quote your Ticket ID.
            </p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li className="flex items-center gap-3">
                <Phone className="size-4 text-primary" /> Hotline{" "}
                <span className="font-mono font-medium">{SUPPORT_CONTACT.hotline}</span>
                <span className="text-muted-foreground">· {SUPPORT_CONTACT.hours}</span>
              </li>
              <li className="flex items-center gap-3">
                <MessageCircle className="size-4 text-primary" /> WhatsApp{" "}
                <span className="font-mono font-medium">{SUPPORT_CONTACT.whatsapp}</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="size-4 text-primary" />
                <span className="font-mono font-medium">{SUPPORT_CONTACT.email}</span>
              </li>
            </ul>
          </Card>
          <Card className="border-primary/30 bg-primary/5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="size-5 text-primary" />
              <h3 className="font-semibold">How the assistant stays honest</h3>
            </div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>• It only states what your live line, quota and area checks show.</li>
              <li>• It never guesses a cause or promises a repair time it can't see.</li>
              <li>• Billing and hardware faults go to a human, with contact details.</li>
              <li>• Nothing is sent to support until you confirm it.</li>
            </ul>
          </Card>
        </div>
      </section>
    </div>
  );
}
