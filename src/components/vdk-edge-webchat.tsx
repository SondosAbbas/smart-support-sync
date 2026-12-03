import { useEffect, useRef, useState } from "react";
import { EDGE_BASE_URL, EDGE_BOT_ID, EDGE_CONFIG_URL, EDGE_CSS_URL, EDGE_SCRIPT_URL } from "@/lib/botpress-config";
import {
  isApprovalConfirmation,
  isApprovalReply,
  isTicketDraft,
  parseTicketEvent,
  parseTicketFromBotText,
  ticketFromDraft,
  type ClientContext,
  type TicketEvent,
} from "@/lib/botpress-sync";
import type { Ticket } from "@/lib/fixmyline";

type Off = () => void;
interface EdgeConversation { on: (event: string, fn: (m: unknown) => void) => Off }
interface EdgeInstance { destroy: () => void }
interface EdgeWebchat {
  mount: (opts: Record<string, unknown>) => Promise<EdgeInstance>;
  setUserData: (d: Record<string, string | number | boolean>) => void;
}
declare global {
  interface Window { VdkEdgeWebchat?: EdgeWebchat }
}

let scriptPromise: Promise<void> | null = null;
function loadEdge(): Promise<void> {
  if (!document.querySelector(`link[href="${EDGE_CSS_URL}"]`)) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = EDGE_CSS_URL;
    document.head.appendChild(css);
  }
  if (window.VdkEdgeWebchat) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = EDGE_SCRIPT_URL;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => { scriptPromise = null; el.remove(); reject(new Error("Edge script failed")); };
    document.head.appendChild(el);
  });
  return scriptPromise;
}

async function loadBotConfig(): Promise<Record<string, unknown>> {
  try {
    const r = await fetch(EDGE_CONFIG_URL);
    const j = (await r.json()) as { webchat?: Record<string, unknown> };
    return j.webchat ?? {};
  } catch {
    return {};
  }
}

function textOf(m: unknown): string {
  if (!m || typeof m !== "object") return "";
  const o = m as Record<string, unknown>;
  const p = (o["payload"] ?? o) as Record<string, unknown>;
  return typeof p["text"] === "string" ? p["text"] : "";
}

const toData = (c: ClientContext) => ({ ...c }) as Record<string, string>;

/** Botpress Edge Webchat mounted in #edge-chat; knows the active client card and syncs tickets. */
export function VdkEdgeWebchat({
  context,
  tickets,
  onTicketEvent,
  onTicketRenamed,
}: {
  context: ClientContext;
  tickets: Ticket[];
  onTicketEvent: (e: TicketEvent) => string | boolean;
  onTicketRenamed: (fromId: string, toId: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const ctxRef = useRef(context);
  ctxRef.current = context;
  const ticketsRef = useRef(tickets);
  ticketsRef.current = tickets;
  const onEvent = useRef(onTicketEvent);
  onEvent.current = onTicketEvent;
  const onRename = useRef(onTicketRenamed);
  onRename.current = onTicketRenamed;

  // Mount once with cleanup; the chat never re-mounts on client switches.
  useEffect(() => {
    let disposed = false;
    let instance: EdgeInstance | null = null;
    let offMsg: Off | null = null;
    let draft: string | null = null;
    let localId: string | null = null;
    const host = hostRef.current;
    if (!host) return;
    const target = document.createElement("div");
    target.id = "edge-chat";
    target.className = "size-full";
    host.appendChild(target);

    const emit = (raw: unknown, type: string) => {
      const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
      const ev = parseTicketEvent({ ...input, type });
      if (!ev) return { ok: false, error: "ticketId is required" };
      const ok = onEvent.current(ev);
      return { ok: ok !== false, ticketId: ev.ticketId, subscriberId: ctxRef.current.subscriberId };
    };

    void (async () => {
      try {
        const [config] = await Promise.all([loadBotConfig(), loadEdge()]);
        const edge = window.VdkEdgeWebchat;
        if (disposed || !edge) return;
        edge.setUserData(toData(ctxRef.current));
        const inst = await edge.mount({
          ...config,
          target: "#edge-chat",
          mode: "embed",
          botId: EDGE_BOT_ID,
          baseUrl: EDGE_BASE_URL,
          context: { client: ctxRef.current },
          actions: {
            get_client_context: async () => ctxRef.current,
            create_ticket: async (input: unknown) => emit(input, "ticket_created"),
            cancel_ticket: async (input: unknown) => emit(input, "ticket_cancelled"),
            list_tickets: async () =>
              ticketsRef.current.map((t) => ({ ticketId: t.id, status: t.status, issue: t.summary[0], subscriber: t.subscriber })),
          },
          onConversationChange: (conv: EdgeConversation) => {
            offMsg?.();
            draft = null;
            localId = null;
            offMsg = conv.on("message", (m) => {
              const msg = (m ?? {}) as Record<string, unknown>;
              if (msg["replayed"]) return; // history, already synced
              const text = textOf(msg);
              if (msg["direction"] === "outgoing") {
                // User approved the pending draft: log it right away.
                if (draft && isApprovalReply(text)) {
                  const ev = ticketFromDraft(draft);
                  const id = onEvent.current(ev);
                  localId = typeof id === "string" && !ev.ticketId ? id : null;
                  draft = null;
                }
                return;
              }
              const ev = parseTicketEvent(msg["payload"]) ?? parseTicketFromBotText(text);
              if (ev?.type === "created" && ev.ticketId && localId) {
                onRename.current(localId, ev.ticketId); // agent assigned its own ID
                localId = null;
                return;
              }
              if (ev) {
                onEvent.current(ev);
                draft = null;
                return;
              }
              if (draft && isApprovalConfirmation(text)) {
                onEvent.current(ticketFromDraft(draft, text));
                draft = null;
                return;
              }
              if (isTicketDraft(text)) {
                draft = text;
                localId = null;
              }
            });
          },
        });
        if (disposed) inst.destroy();
        else { instance = inst; setStatus("ready"); }
      } catch (err) {
        console.error("[FixMyLine] Edge webchat failed", err);
        if (!disposed) setStatus("failed");
      }
    })();

    return () => {
      disposed = true;
      offMsg?.();
      instance?.destroy();
      target.remove();
    };
  }, []);

  // Push the active client card to the agent whenever it changes.
  const key = JSON.stringify(context);
  useEffect(() => {
    window.VdkEdgeWebchat?.setUserData(toData(context));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, status]);

  return (
    <div className="relative size-full" aria-label="FixMyLine AI agent chat">
      <div ref={hostRef} className="size-full" />
      {status !== "ready" && (
        <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-muted-foreground">
          {status === "failed" ? "The AI agent couldn't load. Please refresh the page." : "Connecting to the AI agent…"}
        </p>
      )}
    </div>
  );
}
