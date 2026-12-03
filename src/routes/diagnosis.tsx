import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Copy, Phone, Send, TicketCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, PageHeader, Stat, buttonVariants } from "@/components/fx";
import { useAppState } from "@/lib/app-state";
import { SUPPORT_CONTACT } from "@/lib/fixmyline";
import { lineTones } from "@/lib/line-view";
import {
  DEMO_PROFILES,
  DEMO_PROFILE_ORDER,
  GUARDRAILS,
  buildDiagnosticContext,
  formatContextText,
  respond,
  ticketCreatedReply,
  type ChatTurn,
} from "@/lib/diagnosticsEngine";
import { cn } from "@/lib/utils";
import { VdkEdgeWebchat } from "@/components/vdk-edge-webchat";
import { BOTPRESS_CLIENT_ID } from "@/lib/botpress-config";
import { cancelRequestId, clientContextFor, type TicketEvent } from "@/lib/botpress-sync";

export const Route = createFileRoute("/diagnosis")({
  head: () => ({
    meta: [
      { title: "Smart Diagnosis — FixMyLine" },
      {
        name: "description",
        content:
          "Chat with the live FixMyLine AI agent about your internet, see your line status and log a complaint in one click.",
      },
      { property: "og:title", content: "Smart Diagnosis — FixMyLine" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content:
          "Chat with the live FixMyLine AI agent about your internet, see your line status and log a complaint in one click.",
      },
    ],
  }),
  component: Diagnosis,
});

type Msg = { from: "bot" | "user"; text: string };

function Bubble({ m }: { m: Msg }) {
  return (
    <div className={cn("max-w-[85%] rounded-xl px-3 py-2 text-sm", m.from === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-card border border-border")}>
      {m.text.split("\n").map((l, i) => {
        const h = /^\*\*(.+)\*\*$/.exec(l);
        if (h) return <p key={i} className="mt-1 font-semibold text-primary">{h[1]}</p>;
        if (l.startsWith("- ")) return <p key={i} className="pl-3 before:-ml-3 before:mr-1 before:content-['•']">{l.slice(2)}</p>;
        return l ? <p key={i}>{l}</p> : <div key={i} className="h-2" />;
      })}
    </div>
  );
}

function Diagnosis() {
  const { line, scenario, complaintDraft, logComplaint, cancelTicket, profileId, setProfile } = useAppState();
  const t = lineTones(line);
  const [confirming, setConfirming] = useState(false);
  const [summary, setSummary] = useState("");
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [copiedContext, setCopiedContext] = useState(false);
  const greeting = (): Msg => ({ from: "bot", text: `Hi ${scenario.state.subscriber.name.split(" ")[0]}, I can see your live line status. Describe your internet issue.` });
  const [messages, setMessages] = useState<Msg[]>([greeting()]);
  const [input, setInput] = useState("");
  const [awaiting, setAwaiting] = useState<ChatTurn["awaitingConfirmation"]>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  // Live context is built automatically from the active subscriber/scenario — no manual pasting.
  const liveTelemetry = useMemo(() => buildDiagnosticContext(scenario, line), [line, scenario]);
  const formattedContextSummary = useMemo(() => formatContextText(liveTelemetry), [liveTelemetry]);

  useEffect(() => {
    setMessages([greeting()]);
    setAwaiting(null);
  }, [scenario.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const clientContext = useMemo(() => clientContextFor(line), [line]);

  const handleTicketEvent = (ev: TicketEvent) => {
    if (ev.type === "cancelled") {
      cancelTicket(ev.ticketId);
      setTicketId((cur) => (cur === ev.ticketId ? null : cur));
    } else {
      setTicketId(logComplaint([ev.summary, `Logged by the AI agent for ${line.subscriber.name} (${line.subscriber.id}).`], { id: ev.ticketId, status: ev.status }));
    }
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput("");
    const cancelId = cancelRequestId(text);
    if (cancelId) {
      const ok = cancelTicket(cancelId);
      if (ok) setTicketId((cur) => (cur === cancelId ? null : cur));
      setMessages((m) => [...m, { from: "user", text }, { from: "bot", text: ok ? `**Ticket Cancelled**\n- ${cancelId} was removed from My Requests.` : `I couldn't find an active ticket ${cancelId}.` }]);
      setAwaiting(null);
      return;
    }
    const turn = respond(line, text, awaiting);
    const out: Msg[] = [{ from: "user", text }];
    if (turn.draft) {
      const id = logComplaint(turn.draft);
      setTicketId(id);
      out.push({ from: "bot", text: ticketCreatedReply(id) });
    } else out.push({ from: "bot", text: turn.reply });
    setAwaiting(turn.awaitingConfirmation);
    setMessages((m) => [...m, ...out]);
  };

  useEffect(() => {
    // A new subscriber means a new complaint context.
    setTicketId(null);
    setConfirming(false);
  }, [scenario.id]);

  const handleCopyContext = async () => {
    try {
      await navigator.clipboard.writeText(`${formattedContextSummary}\n\n${scenario.testPrompt}`);
      setCopiedContext(true);
      setTimeout(() => setCopiedContext(false), 2000);
    } catch {
      setCopiedContext(false);
    }
  };

  const confirm = () => {
    const lines = summary
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    setTicketId(
      logComplaint([lines[0] ?? complaintDraft[0], lines.slice(1).join(" ") || complaintDraft[1]]),
    );
    setConfirming(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Live AI agent" title="Smart Diagnosis">
        Describe the problem to our AI agent. Your line status and complaint shortcut stay on the side.
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="h-[600px] w-full overflow-hidden rounded-xl border border-primary/30 bg-background shadow-card">
          {BOTPRESS_CLIENT_ID ? (
            <VdkEdgeWebchat context={clientContext} onTicketEvent={handleTicketEvent} />
          ) : (
          <div className="flex size-full flex-col" aria-label="FixMyLine AI agent chat">
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m, i) => <Bubble key={i} m={m} />)}
              <div ref={endRef} />
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe your internet issue..."
                aria-label="Message"
                className="flex-1 rounded-xl border border-input bg-background/60 px-3 text-sm outline-hidden focus:border-primary"
              />
              <Button type="submit" size="sm" aria-label="Send"><Send className="size-4" /></Button>
            </form>
          </div>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-primary">Live line status</p>
            <p className="mb-2 mt-1 text-sm text-muted-foreground">{scenario.title}</p>
            <Stat label="Line" value={line.line.status} tone={t.line} />
            <Stat label="Router" value={line.line.routerStatus} tone={t.router} />
            <Stat label="Quota left" value={`${line.quota.remainingGb} GB`} tone={t.quota} />
            <Stat label="Area" value={line.area.status} tone={t.area} />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={handleCopyContext}
            >
              {copiedContext ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copiedContext ? "Copied Line Context + Prompt" : "Copy Line Context for Chat"}
            </Button>

            <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Demo subscriber">
              {DEMO_PROFILE_ORDER.map((id) => (
                <Button
                  key={id}
                  type="button"
                  size="sm"
                  variant={profileId === id ? "primary" : "outline"}
                  aria-pressed={profileId === id}
                  title={DEMO_PROFILES[id].blurb}
                  onClick={() => setProfile(id)}
                >
                  {DEMO_PROFILES[id].state.subscriber.name.split(" ")[0]}
                </Button>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to="/simulator" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Simulator
              </Link>
              <Link to="/my-line" className={buttonVariants({ variant: "outline", size: "sm" })}>
                My Line
              </Link>
            </div>
          </Card>

          <Card className="border-primary/30 bg-primary/5">
            <p className="font-semibold">Quick actions</p>
            {confirming ? (
              <div className="mt-3 animate-rise">
                <label htmlFor="complaint-summary" className="text-sm font-medium">
                  This summary will be sent to support
                </label>
                <textarea
                  id="complaint-summary"
                  rows={5}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  className="mt-2 w-full resize-none rounded-xl border border-input bg-background/60 p-3 text-sm leading-relaxed outline-none focus:border-primary"
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={confirm}>
                    <Check /> Confirm & Submit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {ticketId && (
                  <div className="mt-3 animate-rise rounded-xl border border-border bg-background/50 p-3 text-sm">
                    <p className="flex items-center gap-2">
                      <TicketCheck className="size-5 shrink-0 text-success" />
                      <span>
                        Complaint logged — Ticket ID{" "}
                        <span className="font-mono font-medium text-primary">{ticketId}</span>
                      </span>
                    </p>
                    <Link
                      to="/requests"
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-3 w-full")}
                    >
                      Track in My Requests
                    </Link>
                  </div>
                )}
                <Button
                  className="mt-3 w-full"
                  onClick={() => {
                    setSummary(complaintDraft.join("\n"));
                    setConfirming(true);
                  }}
                >
                  Log Complaint Instead of Calling
                </Button>
              </>
            )}
            <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <Phone className="mt-0.5 size-3.5 shrink-0 text-primary" />
              <span>
                Hotline <span className="font-mono text-foreground">{SUPPORT_CONTACT.hotline}</span> (
                {SUPPORT_CONTACT.hours}) · WhatsApp{" "}
                <span className="font-mono text-foreground">{SUPPORT_CONTACT.whatsapp}</span>
              </span>
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
