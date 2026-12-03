import type { LineState, TicketStatus } from "./fixmyline";

/** Client card fields sent to the Botpress agent so it never asks for them. */
export interface ClientContext {
  subscriberName: string;
  subscriberId: string;
  lineStatus: string;
  routerStatus: string;
  quotaStatus: string;
  areaStatus: string;
}

export function clientContextFor(s: LineState): ClientContext {
  const q = s.quota;
  return {
    subscriberName: s.subscriber.name,
    subscriberId: s.subscriber.id,
    lineStatus: s.line.status,
    routerStatus: s.line.routerStatus,
    quotaStatus:
      q.remainingGb <= 0
        ? `Exhausted — recharge needed (speed capped at ${q.cappedSpeedMbps} Mbps)`
        : `${q.remainingGb} GB of ${q.totalGb} GB left, renews ${q.renewsOn}`,
    areaStatus: s.area.status === "Normal" ? "Normal" : `${s.area.status} — ${s.area.detail}`,
  };
}

export type TicketEvent =
  | { type: "created"; ticketId?: string; summary: string; status: TicketStatus }
  | { type: "cancelled"; ticketId: string };

const TICKET_ID = /\b([A-Z]{2,5}-\d{3,8})\b/;
const STATUSES: TicketStatus[] = ["Under Review", "Escalated to Support", "Pending Review", "Forwarded to Operations", "Resolved"];

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Reads a custom event the Botpress agent sends (ticket_created / ticket_cancelled). */
export function parseTicketEvent(raw: unknown): TicketEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const inner = o["payload"] && typeof o["payload"] === "object" ? (o["payload"] as Record<string, unknown>) : o;
  const type = str(inner["type"] ?? o["type"]).toLowerCase();
  const ticketId = str(inner["ticketId"] ?? inner["ticket_id"]).toUpperCase();
  if (!ticketId) return null;
  if (/cancel/.test(type)) return { type: "cancelled", ticketId };
  if (/creat|logged|opened/.test(type)) {
    const status = str(inner["status"] ?? inner["progress"]);
    return {
      type: "created",
      ticketId,
      summary: str(inner["summary"] ?? inner["issue"]) || "Support ticket logged by the AI agent.",
      status: (STATUSES as string[]).includes(status) ? (status as TicketStatus) : "Under Review",
    };
  }
  return null;
}

/** Fallback: reads a ticket ID from the agent's own chat text ("Ticket TKT-1234 created / cancelled"). */
export function parseTicketFromBotText(text: string): TicketEvent | null {
  const m = TICKET_ID.exec(text.toUpperCase());
  if (!m?.[1] || !/ticket/i.test(text)) return null;
  const ticketId = m[1];
  if (/\b(cancel+ed|cancel+ation confirmed|has been withdrawn)\b/i.test(text)) return { type: "cancelled", ticketId };
  if (/\b(created|logged|opened|submitted|registered)\b/i.test(text)) {
    const issue = /(?:issue|summary)\s*[:\-]\s*(.+)/i.exec(text)?.[1]?.split("\n")[0]?.trim();
    return {
      type: "created",
      ticketId,
      summary: issue || "Support ticket logged by the AI agent.",
      status: /escalat/i.test(text) ? "Escalated to Support" : "Under Review",
    };
  }
  return null;
}

/** "cancel ticket TKT-1234" typed in the built-in chat. */
export function cancelRequestId(text: string): string | null {
  if (!/\bcancel/i.test(text)) return null;
  return TICKET_ID.exec(text.toUpperCase())?.[1] ?? null;
}

/** True when an agent message shows a ticket draft waiting for the user's approval. */
export function isTicketDraft(botText: string): boolean {
  return /ticket/i.test(botText) && /\b(draft|create (this|it|a) ticket|shall i (create|log|open)|should i (create|log|open)|confirm|approve|\(yes\/no\))/i.test(botText);
}

/** User reply that approves the pending draft. */
export function isApprovalReply(userText: string): boolean {
  return /^\s*(yes|yeah|yep|y|ok|okay|sure|confirm(ed)?|approve(d)?|go ahead|please do|do it|نعم|ايوه|أيوه|اه|موافق)\b/i.test(userText);
}

/** Agent message confirming the draft was approved, even without a ticket ID. */
export function isApprovalConfirmation(botText: string): boolean {
  return /ticket/i.test(botText) && /\b(approved|has been (created|logged|submitted|registered|opened)|successfully (created|logged|submitted))\b/i.test(botText);
}

/** Builds a ticket from a draft the user approved. */
export function ticketFromDraft(draftText: string, confirmText = ""): Extract<TicketEvent, { type: "created" }> {
  const all = `${draftText}\n${confirmText}`;
  const id = TICKET_ID.exec(confirmText.toUpperCase())?.[1] ?? TICKET_ID.exec(draftText.toUpperCase())?.[1];
  const summary = /(?:summary|issue)\s*[:\-]\s*(.+)/i.exec(all)?.[1]?.split("\n")[0]?.replace(/\*+/g, "").trim();
  const status: TicketStatus = /operations|forward|escalat|technician|field team/i.test(all) ? "Forwarded to Operations" : "Pending Review";
  return { type: "created", ...(id ? { ticketId: id } : {}), summary: summary || "", status };
}
