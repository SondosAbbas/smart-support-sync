// Smart Diagnosis engine: demo profiles, automatic chat context, English-only guardrails
// and the deterministic reply logic. Every reply is English and derived from LineState only.

import { SCENARIOS, type DemoProfileId, type LineState, type Scenario } from "./fixmyline";

/* ---------- demo profiles ---------- */

const base = SCENARIOS.healthy.state;

function profile(
  id: DemoProfileId,
  title: string,
  blurb: string,
  tone: Scenario["tone"],
  testPrompt: string,
  state: LineState,
): Scenario {
  return { id, title, blurb, tone, testPrompt, state };
}

export const DEMO_PROFILES: Record<DemoProfileId, Scenario> = {
  nour: profile(
    "nour",
    "Nour Hassan · FML-4092",
    "Quota 0 GB, speed capped, active maintenance in Nasr City.",
    "warn",
    "Why is my internet so slow?",
    {
      subscriber: { ...base.subscriber, name: "Nour Hassan", id: "FML-4092", region: "Nasr City, Cairo" },
      line: { ...base.line, latencyMs: 24, downloadMbps: 0.9, uploadMbps: 0.4 },
      quota: { ...base.quota, remainingGb: 0, speedCapped: true },
      area: { status: "Maintenance", detail: "Planned fiber cabinet upgrade", eta: "today at 18:30" },
    },
  ),
  kareem: profile(
    "kareem",
    "Kareem Tarek · FML-5108",
    "Unstable line, 18% packet loss, 210 ms latency.",
    "warn",
    "My connection keeps dropping",
    {
      subscriber: {
        ...base.subscriber,
        name: "Kareem Tarek",
        id: "FML-5108",
        region: "Heliopolis, Cairo",
        landline: "02 2418 3307",
      },
      line: {
        ...base.line,
        status: "Unstable",
        session: "Reconnected 6 times in the last hour",
        packetLossPct: 18,
        latencyMs: 210,
        downloadMbps: 11.2,
        uploadMbps: 3.4,
      },
      quota: { ...base.quota, remainingGb: 87 },
      area: { status: "Normal", detail: "No maintenance or outage reported", eta: null },
    },
  ),
  salma: profile(
    "salma",
    "Salma Mahmoud · FML-6214",
    "Line connected, router offline.",
    "danger",
    "My Wi-Fi is not working",
    {
      subscriber: {
        ...base.subscriber,
        name: "Salma Mahmoud",
        id: "FML-6214",
        region: "Maadi, Cairo",
        landline: "02 2525 9961",
      },
      line: {
        ...base.line,
        status: "Connected",
        routerStatus: "Offline",
        session: "Router stopped responding 12 min ago",
        packetLossPct: null,
        latencyMs: null,
        downloadMbps: 0,
        uploadMbps: 0,
      },
      quota: { ...base.quota, remainingGb: 164 },
      area: { status: "Normal", detail: "No maintenance or outage reported", eta: null },
    },
  ),
};

export const DEMO_PROFILE_ORDER: DemoProfileId[] = ["nour", "kareem", "salma"];

export function isDemoProfileId(id: string): id is DemoProfileId {
  return id === "nour" || id === "kareem" || id === "salma";
}

/* ---------- automatic chat context ---------- */

export const ENGLISH_ONLY_RULE =
  "Always reply in English only, whatever language the customer writes in.";

export const GUARDRAILS: string[] = [
  ENGLISH_ONLY_RULE,
  "Use only the live line context provided. Never ask the customer to type or paste their subscriber ID, keys or line status.",
  "Greetings, gibberish or off-topic messages get one short reply that steers back to the internet issue.",
  "Compensation, refund or discount requests: do not promise anything; ask the customer to confirm with yes or no whether to prepare a review request.",
  "Diagnose in this order: 1) area maintenance or outage, 2) quota exhausted or speed cap, 3) line, router and telemetry (packet loss, latency), 4) local checks.",
  "You may prepare a ticket draft but never claim it was submitted. When the customer approves, tell them to click \"Log Complaint Instead of Calling\".",
];

export interface DiagnosticContext {
  scenario: { id: string; title: string; blurb: string };
  subscriber: LineState["subscriber"];
  lineStatus: LineState["line"]["status"];
  routerStatus: LineState["line"]["routerStatus"];
  remainingQuotaGb: number;
  speedCap: { capped: boolean; cappedSpeedMbps: number; planSpeedMbps: number };
  telemetry: {
    packetLossPct: number | null;
    latencyMs: number | null;
    downloadMbps: number;
    uploadMbps: number;
    session: string;
    faultDetail: string | null;
  };
  area: LineState["area"];
  language: "en";
  guardrails: string[];
}

export function buildDiagnosticContext(scenario: Scenario, s: LineState): DiagnosticContext {
  return {
    scenario: { id: scenario.id, title: scenario.title, blurb: scenario.blurb },
    subscriber: s.subscriber,
    lineStatus: s.line.status,
    routerStatus: s.line.routerStatus,
    remainingQuotaGb: s.quota.remainingGb,
    speedCap: {
      capped: s.quota.speedCapped,
      cappedSpeedMbps: s.quota.cappedSpeedMbps,
      planSpeedMbps: s.quota.planSpeedMbps,
    },
    telemetry: {
      packetLossPct: s.line.packetLossPct,
      latencyMs: s.line.latencyMs,
      downloadMbps: s.line.downloadMbps,
      uploadMbps: s.line.uploadMbps,
      session: s.line.session,
      faultDetail: s.line.faultDetail,
    },
    area: s.area,
    language: "en",
    guardrails: GUARDRAILS,
  };
}

/** Plain-text context block passed to the chat; English only. */
export function formatContextText(c: DiagnosticContext): string {
  const t = c.telemetry;
  const area =
    c.area.status === "Normal"
      ? "Normal (no maintenance or outage)"
      : `${c.area.status} - ${c.area.detail}${c.area.eta ? ` (ETA: ${c.area.eta})` : ""}`;
  return [
    "[LIVE LINE CONTEXT]",
    `Scenario: ${c.scenario.title} (${c.scenario.id})`,
    `Subscriber: ${c.subscriber.name} | ${c.subscriber.id} | ${c.subscriber.connectionType} | ${c.subscriber.region}`,
    `Line: ${c.lineStatus} | Router: ${c.routerStatus} | Session: ${t.session}`,
    `Telemetry: Download ${t.downloadMbps} Mbps, Upload ${t.uploadMbps} Mbps, Latency ${t.latencyMs ?? "N/A"} ms, Packet loss ${t.packetLossPct ?? "N/A"}%`,
    t.faultDetail ? `Fault: ${t.faultDetail}` : null,
    `Quota: ${c.remainingQuotaGb} GB remaining | Speed cap: ${c.speedCap.capped ? `Yes (${c.speedCap.cappedSpeedMbps} Mbps)` : "No"}`,
    `Area: ${area}`,
    "",
    "[RULES]",
    ...c.guardrails.map((g, i) => `${i + 1}. ${g}`),
  ]
    .filter((l) => l !== null)
    .join("\n");
}

/* ---------- message classification ---------- */

export type MessageKind = "greeting" | "gibberish" | "offtopic" | "compensation" | "confirm" | "decline" | "issue";

export function classifyMessage(text: string): MessageKind {
  const t = text.trim().toLowerCase();
  if (!t) return "gibberish";
  if (/^(yes|yeah|yep|y|ok|okay|sure|confirm|نعم|ايوه|أيوه|اه)\b/.test(t)) return "confirm";
  if (/^(no|nope|n|cancel|لا)\b/.test(t)) return "decline";
  if (/\b(compensat\w*|refund\w*|discount\w*|credit back|money back|free month)\b|تعويض|خصم|استرداد/.test(t))
    return "compensation";
  if (
    /\b(internet|wifi|wi-fi|router|line|speed|slow|disconnect\w*|offline|outage|maintenance|quota|data|lag\w*|ping|latency|drop\w*|connection|signal|not working|down|complaint|ticket)\b/.test(t) ||
    /نت|انترنت|إنترنت|راوتر|سرعة|بطيء|فصل|قطع|صيانة|باقة|شكوى/.test(t)
  )
    return "issue";
  if (/^(hi|hello|hey|good (morning|evening|afternoon)|salam|thanks|thank you|مرحبا|اهلا|أهلا|السلام)\b/.test(t))
    return "greeting";
  const letters = t.replace(/[^a-z\u0600-\u06ff]/g, "");
  const vowels = (t.match(/[aeiou]/g) ?? []).length;
  if (letters.length < 2 || (/^[a-z]+$/.test(letters) && letters.length >= 4 && vowels / letters.length < 0.15))
    return "gibberish";
  if (!/\s/.test(t) && t.length > 12) return "gibberish";
  return "offtopic";
}

/* ---------- diagnosis with fixed priorities ---------- */

export type DiagnosisStep = "area" | "quota" | "line" | "local";

export interface EngineDiagnosis {
  step: DiagnosisStep;
  message: string;
  draft: [string, string];
}

export function diagnoseByPriority(s: LineState): EngineDiagnosis {
  const { line, quota, area, subscriber } = s;
  const facts = `Line ${line.status.toLowerCase()}, router ${line.routerStatus.toLowerCase()}, ${quota.remainingGb} GB quota left, area ${area.status.toLowerCase()}.`;

  if (area.status !== "Normal") {
    return {
      step: "area",
      message: `There is active ${area.status.toLowerCase()} in ${subscriber.region} (${area.detail.toLowerCase()}), ETA ${area.eta ?? "not announced"}. This is the first thing affecting your service.${quota.speedCapped || quota.remainingGb === 0 ? ` Your quota is also at ${quota.remainingGb} GB with speed capped at ${quota.cappedSpeedMbps} Mbps, so a top-up will be needed after the work ends.` : ""}`,
      draft: [`Service affected by area ${area.status.toLowerCase()} in ${subscriber.region}.`, facts],
    };
  }
  if (quota.speedCapped || quota.remainingGb === 0) {
    return {
      step: "quota",
      message: `Your quota is used up (${quota.remainingGb} GB of ${quota.totalGb} GB left), so speed is capped at ${quota.cappedSpeedMbps} Mbps instead of ${quota.planSpeedMbps} Mbps. A top-up restores full speed, or it renews on ${quota.renewsOn}.`,
      draft: ["Slow speed while quota is exhausted and speed is capped.", facts],
    };
  }
  if (line.status !== "Connected" || line.routerStatus !== "Online" || (line.packetLossPct ?? 0) > 2 || (line.latencyMs ?? 0) > 100) {
    const tel =
      line.packetLossPct === null || line.latencyMs === null
        ? "no telemetry from the router"
        : `${line.packetLossPct}% packet loss and ${line.latencyMs} ms latency`;
    const fix =
      line.routerStatus === "Offline"
        ? "Check the router has power, then unplug it for 30 seconds and plug it back in."
        : line.routerStatus === "Fault"
          ? "This needs a technician."
          : "Restart the router and check the fiber cable is firmly seated.";
    return {
      step: "line",
      message: `Your line is ${line.status.toLowerCase()} and the router is ${line.routerStatus.toLowerCase()}, with ${tel}. ${fix}`,
      draft: [`Line ${line.status.toLowerCase()} / router ${line.routerStatus.toLowerCase()} reported (${tel}).`, facts],
    };
  }
  return {
    step: "local",
    message: "Your line, router, quota and area all look normal. Restart your device and test close to the router or with a cable.",
    draft: ["Customer reports an issue while all line checks are normal.", facts],
  };
}

/* ---------- replies (always English) ---------- */

export interface ChatTurn {
  reply: string;
  /** True while waiting for a yes/no on a compensation request or ticket draft. */
  awaitingConfirmation: "compensation" | "ticket" | null;
  /** Ticket summary to create right away (set when the customer says yes). */
  draft: [string, string] | null;
}

function findings(s: LineState): string[] {
  const { line, quota, area } = s;
  return [
    `Area: ${area.status}${area.status !== "Normal" ? ` - ${area.detail}${area.eta ? ` (ETA ${area.eta})` : ""}` : ""}`,
    `Quota: ${quota.remainingGb} GB left${quota.speedCapped ? `, speed capped at ${quota.cappedSpeedMbps} Mbps` : ""}`,
    `Line: ${line.status} | Router: ${line.routerStatus}`,
    `Telemetry: ${line.packetLossPct ?? "N/A"}% packet loss, ${line.latencyMs ?? "N/A"} ms latency, ${line.downloadMbps} Mbps down`,
  ];
}

function nextSteps(s: LineState, step: DiagnosisStep): string[] {
  const { line, quota, area } = s;
  switch (step) {
    case "area":
      return [`Wait for the ${area.status.toLowerCase()} to finish (ETA ${area.eta ?? "not announced"}).`, ...(quota.speedCapped || quota.remainingGb === 0 ? ["Top up your quota to restore full speed afterwards."] : [])];
    case "quota":
      return ["Top up your quota to restore full speed.", `Or wait for renewal on ${quota.renewsOn}.`];
    case "line":
      return line.routerStatus === "Offline"
        ? ["Check the router has power.", "Unplug it for 30 seconds, then plug it back in."]
        : line.routerStatus === "Fault"
          ? ["A technician visit is needed."]
          : ["Restart the router.", "Check the fiber cable is firmly seated."];
    default:
      return ["Restart your device.", "Test close to the router or with a cable."];
  }
}

const bullets = (items: string[]) => items.map((i) => `- ${i}`).join("\n");

export function ticketCreatedReply(ticketId: string): string {
  return `**Ticket Created**\n- Ticket ID: ${ticketId}\n- Track it in My Requests.`;
}

export function respond(
  s: LineState,
  text: string,
  awaiting: ChatTurn["awaitingConfirmation"] = null,
): ChatTurn {
  const kind = classifyMessage(text);
  const d = diagnoseByPriority(s);

  if (awaiting && kind === "confirm") {
    const draft: [string, string] =
      awaiting === "compensation" ? ["Customer requests a compensation review.", d.draft[1]] : d.draft;
    return { reply: "Creating your ticket now.", awaitingConfirmation: null, draft };
  }
  if (awaiting && kind === "decline") {
    return { reply: "Okay, no ticket will be created. Anything else about your connection?", awaitingConfirmation: null, draft: null };
  }

  switch (kind) {
    case "greeting":
      return { reply: `Hi ${s.subscriber.name.split(" ")[0]}, how can I help with your internet?`, awaitingConfirmation: null, draft: null };
    case "gibberish":
      return { reply: "Sorry, I didn't understand. Please describe your internet issue.", awaitingConfirmation: null, draft: null };
    case "confirm":
    case "decline":
      return { reply: "Please describe your internet issue first.", awaitingConfirmation: null, draft: null };
    case "offtopic":
      return { reply: "I can only help with your internet line, router, quota or area status.", awaitingConfirmation: null, draft: null };
    case "compensation":
      return {
        reply: `I can't approve compensation or discounts, but I can create a review request.\n\n**Ticket Draft Ready for Review**\n${bullets(["Summary: Customer requests a compensation review.", `Details: ${d.draft[1]}`])}\n\nCreate it now? (yes/no)`,
        awaitingConfirmation: "compensation",
        draft: null,
      };
    default:
      return {
        reply: `**What We Found**\n${bullets(findings(s))}\n\n**Next Steps**\n${bullets(nextSteps(s, d.step))}\n\n**Ticket Draft Ready for Review**\n${bullets([`Summary: ${d.draft[0]}`, `Details: ${d.draft[1]}`])}\n\nCreate this ticket now? (yes/no)`,
        awaitingConfirmation: "ticket",
        draft: null,
      };
  }
}
