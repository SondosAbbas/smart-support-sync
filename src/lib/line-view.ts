import type { LineState, Tone } from "./fixmyline";

/** Tones for live values, shared by every page so statuses always look the same. */
export function lineTones(s: LineState) {
  const line: Tone =
    s.line.status === "Connected" ? "ok" : s.line.status === "Unstable" ? "warn" : "danger";
  const router: Tone = s.line.routerStatus === "Online" ? "ok" : "danger";
  const quota: Tone = s.quota.speedCapped || s.quota.remainingGb === 0 ? "warn" : "ok";
  const area: Tone = s.area.status === "Normal" ? "ok" : "warn";
  return { line, router, quota, area };
}
