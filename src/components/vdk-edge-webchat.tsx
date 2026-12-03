import { useEffect, useRef, useState } from "react";
import { BOTPRESS_CLIENT_ID, BOTPRESS_INJECT_URL } from "@/lib/botpress-config";
import { parseTicketEvent, parseTicketFromBotText, type ClientContext, type TicketEvent } from "@/lib/botpress-sync";

type Handler = (e: unknown) => void;
interface BotpressApi {
  init: (cfg: Record<string, unknown>) => void;
  on: (event: string, fn: Handler) => (() => void) | void;
  updateUser?: (u: { data: Record<string, unknown> }) => Promise<unknown> | void;
  sendEvent?: (payload: Record<string, unknown>) => Promise<unknown> | void;
  initialized?: boolean;
}
declare global {
  interface Window { botpress?: BotpressApi }
}

const CONTAINER_ID = "vdk-edge-webchat";
let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (window.botpress) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const el = document.createElement("script");
    el.src = BOTPRESS_INJECT_URL;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => { scriptPromise = null; reject(new Error("Botpress script failed")); };
    document.head.appendChild(el);
  });
  return scriptPromise;
}

function textOf(m: unknown): string {
  if (!m || typeof m !== "object") return "";
  const o = m as Record<string, unknown>;
  const p = (o["payload"] ?? o) as Record<string, unknown>;
  const t = p["text"] ?? (p["block"] as Record<string, unknown> | undefined)?.["text"];
  return typeof t === "string" ? t : "";
}

/** Embedded Botpress Webchat that always knows the active client card and reports ticket events. */
export function VdkEdgeWebchat({
  context,
  onTicketEvent,
}: {
  context: ClientContext;
  onTicketEvent: (e: TicketEvent) => void;
}) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onEvent = useRef(onTicketEvent);
  onEvent.current = onTicketEvent;

  // Mount once: load script, init embedded chat, subscribe to events, clean up on unmount.
  useEffect(() => {
    let cancelled = false;
    const offs: Array<() => void> = [];
    loadScript()
      .then(() => {
        const bp = window.botpress;
        if (cancelled || !bp) return;
        const sub = (name: string, fn: Handler) => {
          const off = bp.on(name, fn);
          if (typeof off === "function") offs.push(off);
        };
        sub("webchat:ready", () => !cancelled && setReady(true));
        sub("webchat:initialized", () => !cancelled && setReady(true));
        sub("customEvent", (e) => {
          const ev = parseTicketEvent(e);
          if (ev) onEvent.current(ev);
        });
        sub("message", (m) => {
          const dir = (m as Record<string, unknown> | null)?.["direction"];
          if (dir === "outgoing") return; // user's own message
          const ev = parseTicketFromBotText(textOf(m));
          if (ev) onEvent.current(ev);
        });
        if (!bp.initialized) {
          bp.init({
            clientId: BOTPRESS_CLIENT_ID,
            selector: `#${CONTAINER_ID}`,
            configuration: {
              botName: "FixMyLine Agent",
              color: "#f97316",
              themeMode: "dark",
              variant: "solid",
              radius: 3,
            },
          });
        } else setReady(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      offs.forEach((off) => off());
    };
  }, []);

  // Push client card context whenever the chat is ready or the active client changes.
  const key = JSON.stringify(context);
  useEffect(() => {
    if (!ready) return;
    const bp = window.botpress;
    const data = { ...context };
    void Promise.resolve(bp?.updateUser?.({ data })).catch(() => undefined);
    void Promise.resolve(bp?.sendEvent?.({ type: "client_context", ...data })).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);

  return (
    <div className="relative size-full">
      <div id={CONTAINER_ID} className="size-full" aria-label="FixMyLine AI agent chat" />
      {!ready && (
        <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
          {failed ? "The AI agent couldn't load. Please refresh the page." : "Connecting to the AI agent…"}
        </p>
      )}
    </div>
  );
}
