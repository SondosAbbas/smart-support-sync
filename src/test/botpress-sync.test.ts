import { describe, expect, it } from "vitest";
import { cancelRequestId, isApprovalReply, isTicketDraft, parseTicketEvent, parseTicketFromBotText, ticketFromDraft } from "@/lib/botpress-sync";

describe("botpress ticket sync", () => {
  it("reads a created ticket event", () => {
    expect(parseTicketEvent({ type: "ticket_created", ticketId: "tkt-4321", summary: "Lag", status: "Escalated to Support" }))
      .toEqual({ type: "created", ticketId: "TKT-4321", summary: "Lag", status: "Escalated to Support" });
  });
  it("reads a cancelled ticket event inside a payload", () => {
    expect(parseTicketEvent({ payload: { type: "ticket_cancelled", ticketId: "TKT-4321" } }))
      .toEqual({ type: "cancelled", ticketId: "TKT-4321" });
  });
  it("detects cancellation in agent text", () => {
    expect(parseTicketFromBotText("Your ticket TKT-5137 has been cancelled.")).toEqual({ type: "cancelled", ticketId: "TKT-5137" });
  });
  it("detects creation in agent text", () => {
    expect(parseTicketFromBotText("Ticket TKT-2001 created.\nIssue: Connection freezing")?.type).toBe("created");
  });
  it("finds the ticket the user wants to cancel", () => {
    expect(cancelRequestId("please cancel ticket tkt-5137")).toBe("TKT-5137");
    expect(cancelRequestId("cancel")).toBeNull();
  });
  it("recognises a draft and a yes approval", () => {
    expect(isTicketDraft("Ticket Draft Ready for Review\n- Summary: Line down\nCreate this ticket now? (yes/no)")).toBe(true);
    expect(isApprovalReply("yes please")).toBe(true);
    expect(isApprovalReply("no")).toBe(false);
  });
  it("builds a ticket from an approved draft without an ID", () => {
    expect(ticketFromDraft("Ticket Draft\n- Summary: Router offline\nForwarded to operations")).toEqual({
      type: "created", summary: "Router offline", status: "Forwarded to Operations",
    });
    expect(ticketFromDraft("Ticket Draft\nSummary: Slow speed").status).toBe("Pending Review");
  });
});
