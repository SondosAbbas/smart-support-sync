import { describe, expect, it } from "vitest";
import { DEMO_PROFILES, classifyMessage, diagnoseByPriority, respond } from "@/lib/diagnosticsEngine";

const nour = DEMO_PROFILES.nour.state;
const kareem = DEMO_PROFILES.kareem.state;
const salma = DEMO_PROFILES.salma.state;

describe("diagnosticsEngine", () => {
  it("puts area maintenance before the quota cap", () => {
    expect(diagnoseByPriority(nour).step).toBe("area");
    expect(diagnoseByPriority({ ...nour, area: { status: "Normal", detail: "", eta: null } }).step).toBe("quota");
  });
  it("flags unstable telemetry and an offline router as line issues", () => {
    expect(diagnoseByPriority(kareem).step).toBe("line");
    expect(diagnoseByPriority(salma).step).toBe("line");
  });
  it("replies in English even to Arabic input", () => {
    const r = respond(kareem, "النت بيقطع");
    expect(r.reply).not.toMatch(/[\u0600-\u06ff]/);
  });
  it("answers greetings and gibberish briefly", () => {
    expect(classifyMessage("hello")).toBe("greeting");
    expect(classifyMessage("asdfghjkl")).toBe("gibberish");
    expect(respond(nour, "what's the weather").reply).toMatch(/only help/);
  });
  it("uses the three sections for an issue", () => {
    const r = respond(kareem, "my connection keeps dropping");
    expect(r.reply).toMatch(/\*\*What We Found\*\*[\s\S]*\*\*Next Steps\*\*[\s\S]*\*\*Ticket Draft Ready for Review\*\*/);
  });
  it("asks yes/no for compensation and creates the ticket on yes", () => {
    const ask = respond(nour, "I want a refund");
    expect(ask.awaitingConfirmation).toBe("compensation");
    const yes = respond(nour, "yes", ask.awaitingConfirmation);
    expect(yes.draft).not.toBeNull();
    expect(yes.awaitingConfirmation).toBeNull();
  });
});
