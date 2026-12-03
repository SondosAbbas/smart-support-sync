// FixMyLine domain: sample data, demo scenarios and the deterministic diagnosis engine.
// Everything the assistant says is derived from LineState here — nothing is invented.

export type ScenarioId = "healthy" | "offline" | "quota" | "outage" | "hardware";
/** Named demo subscribers (see diagnosticsEngine.ts). */
export type DemoProfileId = "nour" | "kareem" | "salma";
export type Tone = "ok" | "warn" | "danger" | "info" | "neutral";

export interface LineState {
  subscriber: {
    name: string;
    id: string;
    region: string;
    connectionType: "Fiber" | "DSL";
    plan: string;
    landline: string;
  };
  line: {
    status: "Connected" | "Disconnected" | "Unstable";
    routerStatus: "Online" | "Offline" | "Fault";
    routerModel: string;
    session: string;
    packetLossPct: number | null;
    latencyMs: number | null;
    downloadMbps: number;
    uploadMbps: number;
    faultDetail: string | null;
  };
  quota: {
    totalGb: number;
    remainingGb: number;
    speedCapped: boolean;
    planSpeedMbps: number;
    cappedSpeedMbps: number;
    renewsOn: string;
  };
  area: {
    status: "Normal" | "Maintenance" | "Outage";
    detail: string;
    eta: string | null;
  };
}

export interface Scenario {
  id: ScenarioId | DemoProfileId;
  title: string;
  blurb: string;
  tone: Tone;
  testPrompt: string;
  state: LineState;
}

const subscriber: LineState["subscriber"] = {
  name: "Nour Hassan",
  id: "SUB-204-88317",
  region: "Nasr City, Cairo",
  connectionType: "Fiber",
  plan: "Home Fiber 100 · 250 GB",
  landline: "02 2270 0148",
};

const healthy: LineState = {
  subscriber,
  line: {
    status: "Connected",
    routerStatus: "Online",
    routerModel: "FiberBox HG-8245",
    session: "Up 6d 4h 12m",
    packetLossPct: 0.2,
    latencyMs: 14,
    downloadMbps: 96.4,
    uploadMbps: 47.8,
    faultDetail: null,
  },
  quota: {
    totalGb: 250,
    remainingGb: 132,
    speedCapped: false,
    planSpeedMbps: 100,
    cappedSpeedMbps: 1,
    renewsOn: "18 Dec 2026",
  },
  area: {
    status: "Normal",
    detail: "No maintenance or outage reported",
    eta: null,
  },
};

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  healthy: {
    id: "healthy",
    title: "Healthy Connection",
    blurb: "Everything normal — line connected, quota available, no area issues.",
    tone: "ok",
    testPrompt: "Why is my speed so slow?",
    state: healthy,
  },
  offline: {
    id: "offline",
    title: "Line / Router Offline",
    blurb: "Disconnected line, 132 GB remaining, no area outage.",
    tone: "danger",
    testPrompt: "My internet suddenly disconnected",
    state: {
      ...healthy,
      line: {
        ...healthy.line,
        status: "Disconnected",
        routerStatus: "Offline",
        session: "Dropped 18 min ago",
        packetLossPct: null,
        latencyMs: null,
        downloadMbps: 0,
        uploadMbps: 0,
      },
    },
  },
  quota: {
    id: "quota",
    title: "Quota Exhausted / Speed Capped",
    blurb: "Connected line, 0 GB remaining, speed throttled.",
    tone: "warn",
    testPrompt: "Why is my speed so slow?",
    state: {
      ...healthy,
      line: { ...healthy.line, latencyMs: 22, downloadMbps: 0.9, uploadMbps: 0.4 },
      quota: { ...healthy.quota, remainingGb: 0, speedCapped: true },
    },
  },
  outage: {
    id: "outage",
    title: "Area Maintenance / Outage",
    blurb: "Active maintenance in the subscriber's region with an ETA.",
    tone: "warn",
    testPrompt: "Is there an outage in my area?",
    state: {
      ...healthy,
      line: {
        ...healthy.line,
        status: "Disconnected",
        session: "No signal for 41 min",
        packetLossPct: null,
        latencyMs: null,
        downloadMbps: 0,
        uploadMbps: 0,
      },
      area: {
        status: "Maintenance",
        detail: "Planned fiber cabinet upgrade",
        eta: "today at 18:30",
      },
    },
  },
  hardware: {
    id: "hardware",
    title: "Out-of-Scope / Hardware Fault",
    blurb: "Router reports a fault — needs a complaint or human support.",
    tone: "danger",
    testPrompt: "I have a billing/hardware issue",
    state: {
      ...healthy,
      line: {
        ...healthy.line,
        status: "Unstable",
        routerStatus: "Fault",
        session: "Reconnected 9 times in the last hour",
        packetLossPct: 38,
        latencyMs: 240,
        downloadMbps: 3.1,
        uploadMbps: 0.6,
        faultDetail: "Optical port fault — red LOS light on the router",
      },
    },
  },
};

export const SCENARIO_ORDER: ScenarioId[] = ["healthy", "offline", "quota", "outage", "hardware"];

export const SUPPORT_CONTACT = {
  hotline: "16555",
  hours: "24/7",
  whatsapp: "+20 100 555 0142",
  email: "care@fixmyline.example",
};

export const QUICK_PROMPTS = [
  "My internet suddenly disconnected",
  "Why is my speed so slow?",
  "Is there an outage in my area?",
  "I have a billing/hardware issue",
];

/* ---------- simulated tools: each one only reads LineState ---------- */

export type ToolName =
  | "get_subscriber_profile"
  | "run_line_diagnostic"
  | "check_data_quota"
  | "check_area_outage"
  | "create_support_ticket"
  | "get_customer_support_contact";

export interface ToolCheck {
  name: ToolName;
  result: string;
  tone: Tone;
}

export const tools = {
  get_subscriber_profile(s: LineState): ToolCheck {
    const p = s.subscriber;
    return {
      name: "get_subscriber_profile",
      result: `${p.name} · ${p.id} · ${p.connectionType} · ${p.region}`,
      tone: "ok",
    };
  },
  run_line_diagnostic(s: LineState): ToolCheck {
    const l = s.line;
    const metrics =
      l.latencyMs === null || l.packetLossPct === null
        ? "no signal"
        : `${l.latencyMs} ms latency, ${l.packetLossPct}% packet loss`;
    return {
      name: "run_line_diagnostic",
      result: `Line ${l.status.toLowerCase()} · router ${l.routerStatus.toLowerCase()} · ${metrics}`,
      tone: l.status === "Connected" && l.routerStatus === "Online" ? "ok" : "danger",
    };
  },
  check_data_quota(s: LineState): ToolCheck {
    const q = s.quota;
    return {
      name: "check_data_quota",
      result: `${q.remainingGb} GB of ${q.totalGb} GB remaining · ${
        q.speedCapped ? `speed capped at ${q.cappedSpeedMbps} Mbps` : "no speed cap"
      }`,
      tone: q.speedCapped || q.remainingGb === 0 ? "warn" : "ok",
    };
  },
  check_area_outage(s: LineState): ToolCheck {
    const a = s.area;
    return {
      name: "check_area_outage",
      result:
        a.status === "Normal"
          ? `No maintenance or outage in ${s.subscriber.region}`
          : `${a.status} in ${s.subscriber.region}: ${a.detail} · ETA ${a.eta ?? "not announced"}`,
      tone: a.status === "Normal" ? "ok" : "warn",
    };
  },
  get_customer_support_contact(): ToolCheck {
    return {
      name: "get_customer_support_contact",
      result: `Hotline ${SUPPORT_CONTACT.hotline} (${SUPPORT_CONTACT.hours}) · WhatsApp ${SUPPORT_CONTACT.whatsapp}`,
      tone: "info",
    };
  },
  create_support_ticket(ticketId: string): ToolCheck {
    return {
      name: "create_support_ticket",
      result: `Ticket ${ticketId} created and sent to support`,
      tone: "ok",
    };
  },
};

/* ---------- intent + diagnosis ---------- */

export type Intent = "disconnect" | "slow" | "outage" | "human" | "general";

/**
 * Word-boundary regexes (so "download" is not "down", "recharge" is not "charge"),
 * plus Arabic keywords in separate patterns because \b does not work with Arabic.
 */
export function detectIntent(text: string): Intent {
  const t = text.toLowerCase();
  if (
    /\b(bill\w*|invoice|payment|refund|hardware|broken|damaged|red light|replace\w*)\b|\bcharge\w*/.test(t) ||
    /فاتور|استرداد|بايظ|مكسور|لمبة حمرا/.test(t)
  )
    return "human";
  if (/\b(outage|maintenance|my area|neighbou?rs?)\b/.test(t) || /انقطاع|صيانة|منطقتي/.test(t))
    return "outage";
  if (/\b(slow\w*|speed|lag(gy|ging)?|buffer\w*)\b/.test(t) || /بطيء|بطئ|بطيئ|تقيل|سرعة/.test(t))
    return "slow";
  if (
    /\b(disconnect\w*|dropped|no internet|offline|not working|cuts?|down)\b/.test(t) ||
    /فاصل|فصل|قطع|مفيش نت|مش شغال/.test(t)
  )
    return "disconnect";
  return "general";
}

export interface Diagnosis {
  intent: Intent;
  tools: ToolCheck[];
  tone: Tone;
  cause: string;
  step: string;
  outcome: string;
  /** Needs a person: complaint is escalated and support contacts are shown. */
  needsHuman: boolean;
  /** Plain-language two-line summary pre-filled into the complaint. */
  ticketSummary: [string, string];
  checksLabel: string;
}

/** One sentence of verified facts, reused in every complaint summary. */
export function factsLine(s: LineState): string {
  const area =
    s.area.status === "Normal"
      ? "no area maintenance is active"
      : `area ${s.area.status.toLowerCase()} is active (ETA ${s.area.eta ?? "not announced"})`;
  return `Line is ${s.line.status.toLowerCase()}, ${s.quota.remainingGb} GB quota remains, and ${area}.`;
}

export function diagnose(s: LineState, intent: Intent): Diagnosis {
  const { line, quota, area, subscriber } = s;
  const facts = factsLine(s);
  const fullChecks = [
    tools.get_subscriber_profile(s),
    tools.run_line_diagnostic(s),
    tools.check_data_quota(s),
    tools.check_area_outage(s),
  ];
  const fullLabel = "Checked line status, data quota and area status";

  if (intent === "human") {
    const fault = line.routerStatus === "Fault";
    return {
      intent,
      tools: [
        tools.get_subscriber_profile(s),
        tools.run_line_diagnostic(s),
        tools.get_customer_support_contact(),
      ],
      tone: fault ? "danger" : "info",
      cause: fault
        ? `Your router is reporting a hardware fault: ${line.faultDetail}. This can't be fixed remotely or by restarting.`
        : `Billing and hardware requests are outside what I can verify — I can only read your line, quota and area status. Right now: ${facts}`,
      step: "Log a complaint so a support agent picks this up, or contact customer support directly.",
      outcome: fault
        ? "Support reviews the fault report and arranges a technician visit or router replacement."
        : "A support agent reviews your account and replies on your ticket.",
      needsHuman: true,
      ticketSummary: [
        fault
          ? `Router hardware fault reported: ${line.faultDetail}.`
          : "Customer needs help with a billing or hardware request the assistant cannot verify.",
        facts,
      ],
      checksLabel: "Checked line status and looked up support contacts",
    };
  }

  const noOutagePrefix =
    intent === "outage" && area.status === "Normal"
      ? `No maintenance or outage is active in ${subscriber.region}. `
      : "";

  // Area issue: blame it only if the line is actually affected, or the user asked about outages.
  const lineDown = line.status !== "Connected";
  if (area.status !== "Normal" && (lineDown || intent === "outage")) {
    const eta = area.eta ?? "(no ETA announced yet)";
    return {
      intent,
      tools: fullChecks,
      tone: lineDown ? "warn" : "info",
      cause: lineDown
        ? `There is ${area.status.toLowerCase()} in ${subscriber.region} (${area.detail.toLowerCase()}). Your line is ${line.status.toLowerCase()} because of it — your router and your ${quota.remainingGb} GB quota are not the cause.`
        : `There is ${area.status.toLowerCase()} in ${subscriber.region} (${area.detail.toLowerCase()}), but your line is still connected, so it isn't affecting you right now.`,
      step: lineDown
        ? `No action needed on your side. Leave the router powered on until work finishes ${eta}.`
        : `No action needed. Brief interruptions are possible until ${eta}.`,
      outcome: lineDown
        ? `Service returns automatically once the ${area.status.toLowerCase()} ends. If it is still down 30 minutes after the ETA, log a complaint.`
        : "If your connection drops, it returns automatically when the work ends.",
      needsHuman: false,
      ticketSummary: [
        `Service affected by area ${area.status.toLowerCase()} in ${subscriber.region}.`,
        facts,
      ],
      checksLabel: fullLabel,
    };
  }

  if (line.routerStatus === "Fault") {
    return {
      intent,
      tools: [...fullChecks, tools.get_customer_support_contact()],
      tone: "danger",
      cause: `${noOutagePrefix}Your router is reporting a hardware fault: ${line.faultDetail}. Packet loss is ${line.packetLossPct}% and the line is unstable.`,
      step: "This needs a technician. Log a complaint so support receives the fault details without you calling.",
      outcome: "Support reviews the fault report and arranges a technician visit or router replacement.",
      needsHuman: true,
      ticketSummary: [`Router hardware fault reported: ${line.faultDetail}.`, facts],
      checksLabel: fullLabel,
    };
  }

  if (line.status === "Disconnected") {
    return {
      intent,
      tools: fullChecks,
      tone: "danger",
      cause: `${noOutagePrefix}Your line is disconnected and the router is ${line.routerStatus.toLowerCase()} (${line.session.toLowerCase()}). You still have ${quota.remainingGb} GB of quota${noOutagePrefix ? "" : ` and there is no outage in ${subscriber.region}`}, so the problem is between your router and the line.`,
      step: "Unplug the router for 30 seconds, plug it back in, and check the fiber cable is firmly seated.",
      outcome:
        "The internet light turns solid within 2–3 minutes and the line shows as connected. If it stays off, log a complaint.",
      needsHuman: false,
      ticketSummary: ["Internet line disconnected and router offline after restart attempt.", facts],
      checksLabel: fullLabel,
    };
  }

  // Unstable line without a router fault (previously fell through to "everything is fine").
  if (line.status === "Unstable") {
    const metrics =
      line.latencyMs === null || line.packetLossPct === null
        ? ""
        : ` (${line.latencyMs} ms latency, ${line.packetLossPct}% packet loss)`;
    return {
      intent,
      tools: fullChecks,
      tone: "warn",
      cause: `${noOutagePrefix}Your line is unstable${metrics} — ${line.session.toLowerCase()}. No area outage is active, so the problem is on your line or router.`,
      step: "Restart the router, check the fiber cable is firmly seated, and test again in a few minutes.",
      outcome:
        "A stable connection with low packet loss. If it keeps dropping, log a complaint so support can check the line.",
      needsHuman: false,
      ticketSummary: ["Unstable line with repeated reconnects reported.", facts],
      checksLabel: fullLabel,
    };
  }

  if (quota.speedCapped || quota.remainingGb === 0) {
    return {
      intent,
      tools: fullChecks,
      tone: "warn",
      cause: `${noOutagePrefix}Your line is connected, but your data quota is used up (${quota.remainingGb} GB of ${quota.totalGb} GB left), so speed is capped at ${quota.cappedSpeedMbps} Mbps instead of ${quota.planSpeedMbps} Mbps.`,
      step: `Add a data top-up to restore full speed now, or wait for your quota to renew on ${quota.renewsOn}.`,
      outcome: `Speed returns to ${quota.planSpeedMbps} Mbps within a few minutes of the top-up, with no router restart needed.`,
      needsHuman: false,
      ticketSummary: ["Slow speed reported while data quota is exhausted and speed is capped.", facts],
      checksLabel: fullLabel,
    };
  }

  const healthyCause: Record<Exclude<Intent, "human">, string> = {
    disconnect: `I can't find a disconnection right now: your line is connected and the router is online (${line.session.toLowerCase()}).`,
    slow: `I can't find a network-side slowdown: you're getting ${line.downloadMbps} Mbps with ${line.latencyMs} ms latency, and your quota is not capped (${quota.remainingGb} GB left).`,
    outage: `No maintenance or outage is active in ${subscriber.region}, and your line is connected.`,
    general: `Everything checks out: line connected, router online, ${quota.remainingGb} GB of quota left, and no area issues.`,
  };

  return {
    intent,
    tools: fullChecks,
    tone: "ok",
    cause: healthyCause[intent],
    step: "Restart the affected device and test close to the router, or with a cable if you can.",
    outcome: `Speeds close to your plan's ${quota.planSpeedMbps} Mbps on that device. If the issue continues, log a complaint so support can look deeper.`,
    needsHuman: false,
    ticketSummary: [
      "Customer reports a connection problem although live checks show a healthy line.",
      facts,
    ],
    checksLabel: fullLabel,
  };
}

/* ---------- optional: grounded prompt if you later connect an LLM ---------- */

/**
 * Builds a system prompt that limits an LLM to the subscriber's own data.
 * The LLM only explains the already-computed diagnosis; it never decides the cause.
 * Call this on the server only.
 */
export function buildGroundedPrompt(s: LineState, userText: string): string {
  const d = diagnose(s, detectIntent(userText));
  return [
    "You are FixMyLine, a telecom support assistant.",
    "Answer ONLY from the subscriber data and diagnosis below. If something is not in them, say you cannot verify it and offer to log a complaint.",
    "Do not change the diagnosis. Explain it simply, then give the step and the expected outcome.",
    `Subscriber data: ${JSON.stringify(s)}`,
    `Diagnosis: ${JSON.stringify({ cause: d.cause, step: d.step, outcome: d.outcome, needsHuman: d.needsHuman })}`,
    `Customer message: ${userText}`,
  ].join("\n");
}

/* ---------- tickets + activity ---------- */

export type TicketStatus =
  | "Under Review"
  | "Escalated to Support"
  | "Pending Review"
  | "Forwarded to Operations"
  | "Resolved";

export interface Ticket {
  id: string;
  date: string;
  status: TicketStatus;
  summary: [string, string];
  /** Subscriber the ticket was logged for. */
  subscriber?: { name: string; id: string };
}

export interface Activity {
  id: string;
  date: string;
  text: string;
  kind: "check" | "ticket" | "fix";
}

export function newTicketId(existing: string[]): string {
  let id = "";
  do {
    id = `TKT-${1000 + Math.floor(Math.random() * 9000)}`;
  } while (existing.includes(id));
  return id;
}

export function ticketStatusFor(d: Pick<Diagnosis, "needsHuman">): TicketStatus {
  return d.needsHuman ? "Escalated to Support" : "Under Review";
}

export const SAMPLE_TICKETS: Ticket[] = [
  {
    id: "TKT-5137",
    date: "30 Nov 2026, 21:14",
    status: "Under Review",
    summary: [
      "Internet line disconnected and router offline after restart attempt.",
      "Line is disconnected, 132 GB quota remains, and no area maintenance is active.",
    ],
  },
  {
    id: "TKT-4821",
    date: "21 Nov 2026, 19:40",
    status: "Resolved",
    summary: [
      "Slow evening speeds reported while quota was available and line was connected.",
      "Support rebalanced the neighbourhood node; speeds returned to 100 Mbps.",
    ],
  },
];

export const SAMPLE_ACTIVITY: Activity[] = [
  { id: "a3", date: "30 Nov 2026, 21:14", text: "Confirmed support ticket submission (TKT-5137)", kind: "ticket" },
  { id: "a2", date: "30 Nov 2026, 21:09", text: "Restarted the router as recommended", kind: "fix" },
  { id: "a1", date: "30 Nov 2026, 21:06", text: "Checked line status and data quota", kind: "check" },
];

/** Complaint logged straight from the side panel: summary and status come from the line data only. */
export function complaintFor(s: LineState): { summary: [string, string]; status: TicketStatus } {
  const d = diagnose(s, "general");
  return { summary: d.ticketSummary, status: ticketStatusFor(d) };
}
