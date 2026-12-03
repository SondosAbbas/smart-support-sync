import { describe, it, expect } from "vitest";
import {
  SCENARIOS,
  SCENARIO_ORDER,
  buildGroundedPrompt,
  detectIntent,
  diagnose,
} from "@/lib/fixmyline";

describe("detectIntent", () => {
  it("maps the quick prompts", () => {
    expect(detectIntent("My internet suddenly disconnected")).toBe("disconnect");
    expect(detectIntent("Why is my speed so slow?")).toBe("slow");
    expect(detectIntent("Is there an outage in my area?")).toBe("outage");
    expect(detectIntent("I have a billing/hardware issue")).toBe("human");
  });

  it("does not match words inside other words", () => {
    expect(detectIntent("download failed")).toBe("general");
    expect(detectIntent("I want to recharge")).toBe("general");
  });

  it("understands Arabic", () => {
    expect(detectIntent("النت فاصل")).toBe("disconnect");
    expect(detectIntent("النت بطيء")).toBe("slow");
  });
});

describe("diagnose per scenario (using each scenario's testPrompt)", () => {
  const run = (id: (typeof SCENARIO_ORDER)[number]) => {
    const sc = SCENARIOS[id];
    return diagnose(sc.state, detectIntent(sc.testPrompt));
  };

  it("healthy", () => {
    const d = run("healthy");
    expect(d.tone).toBe("ok");
    expect(d.needsHuman).toBe(false);
  });

  it("offline", () => {
    const d = run("offline");
    expect(d.tone).toBe("danger");
    expect(d.cause).toContain("disconnected");
  });

  it("quota", () => {
    const d = run("quota");
    expect(d.tone).toBe("warn");
    expect(d.cause).toContain("capped at 1 Mbps");
  });

  it("outage", () => {
    const d = run("outage");
    expect(d.cause).toContain("maintenance");
    expect(d.step).toContain("18:30");
  });

  it("hardware", () => {
    const d = run("hardware");
    expect(d.needsHuman).toBe(true);
    expect(d.tone).toBe("danger");
  });
});

describe("edge cases", () => {
  const base = SCENARIOS.healthy.state;

  it("maintenance while the line is up does not blame the outage", () => {
    const s = {
      ...base,
      area: { status: "Maintenance" as const, detail: "Planned upgrade", eta: "tonight" },
    };
    const d = diagnose(s, "outage");
    expect(d.cause).not.toContain("because of it");
    expect(d.cause).toContain("still connected");
  });

  it("unstable line is not reported as healthy", () => {
    const s = {
      ...base,
      line: {
        ...base.line,
        status: "Unstable" as const,
        packetLossPct: 12,
        latencyMs: 90,
        session: "Reconnected 3 times",
      },
    };
    const d = diagnose(s, "slow");
    expect(d.cause).toContain("unstable");
    expect(d.tone).toBe("warn");
  });
});

describe("buildGroundedPrompt", () => {
  it("contains the subscriber's own data and the computed diagnosis", () => {
    const s = SCENARIOS.quota.state;
    const p = buildGroundedPrompt(s, "Why is my speed so slow?");
    expect(p).toContain(s.subscriber.id);
    expect(p).toContain("capped at 1 Mbps");
  });
});
