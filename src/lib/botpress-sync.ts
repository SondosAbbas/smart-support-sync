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
  | { type: "created"; ticketId: string; summary: string; status: TicketStatus }
  | { type: "cancelled"; ticketId: string };

const TICKET_ID = /\b([A-Z]{2,5}-\d{3,8})\b/;
const STATUSES: TicketStatus[] = ["Under Review", "Escalated to Support", "Resolved"];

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
