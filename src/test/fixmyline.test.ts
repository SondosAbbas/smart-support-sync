import { describe, expect, it } from "vitest";
import { SCENARIOS, complaintFor, detectIntent, diagnose, newTicketId, ticketStatusFor } from "@/lib/fixmyline";

describe("FixMyLine diagnosis rules", () => {
  it("offline scenario: line disconnected, 132 GB remaining, no area outage", () => {
    const s = SCENARIOS.offline.state;
    expect(s.line.status).toBe("Disconnected");
    expect(s.quota.remainingGb).toBe(132);
    expect(s.area.status).toBe("Normal");
    const d = diagnose(s, detectIntent("My internet suddenly disconnected"));
    expect(d.ticketSummary[1]).toBe(
      "Line is disconnected, 132 GB quota remains, and no area maintenance is active.",
    );
    expect(d.needsHuman).toBe(false);
  });

  it("quota scenario: connected line, 0 GB remaining, speed throttled", () => {
    const s = SCENARIOS.quota.state;
    expect(s.line.status).toBe("Connected");
    expect(s.quota.remainingGb).toBe(0);
    expect(s.quota.speedCapped).toBe(true);
    expect(diagnose(s, "slow").cause).toContain("capped at 1 Mbps");
  });

  it("area maintenance is reported with its ETA and blamed before the router", () => {
    const s = SCENARIOS.outage.state;
    const d = diagnose(s, "disconnect");
    expect(d.cause).toContain("maintenance in Nasr City, Cairo");
    expect(d.step).toContain(s.area.eta as string);
  });

  it("billing/hardware issues are out of scope and escalate to human support", () => {
    const d = diagnose(SCENARIOS.hardware.state, detectIntent("I have a billing/hardware issue"));
    expect(d.needsHuman).toBe(true);
    expect(d.tools.map((t) => t.name)).toContain("get_customer_support_contact");
    expect(ticketStatusFor(d)).toBe("Escalated to Support");
  });

  it("healthy scenario never invents a fault", () => {
    const d = diagnose(SCENARIOS.healthy.state, "slow");
    expect(d.tone).toBe("ok");
    expect(d.needsHuman).toBe(false);
  });

  it("ticket IDs look like TKT-xxxx and never repeat an existing one", () => {
    const existing = ["TKT-5137", "TKT-4821"];
    for (let i = 0; i < 50; i++) {
      const id = newTicketId(existing);
      expect(id).toMatch(/^TKT-\d{4}$/);
      expect(existing).not.toContain(id);
    }
  });

  it("side-panel complaint is escalated for a hardware fault and reviewed otherwise", () => {
    expect(complaintFor(SCENARIOS.hardware.state).status).toBe("Escalated to Support");
    expect(complaintFor(SCENARIOS.quota.state).status).toBe("Under Review");
    expect(complaintFor(SCENARIOS.offline.state).summary[0]).not.toBe("");
  });
});
