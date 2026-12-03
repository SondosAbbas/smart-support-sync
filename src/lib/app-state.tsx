import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import {
  SAMPLE_ACTIVITY,
  SAMPLE_TICKETS,
  SCENARIOS,
  complaintFor,
  newTicketId,
  type Activity,
  type LineState,
  type Scenario,
  type ScenarioId,
  type Ticket,
  type TicketStatus,
  type DemoProfileId,
} from "./fixmyline";
import { DEMO_PROFILES, diagnoseByPriority } from "./diagnosticsEngine";

interface AppState {
  scenario: Scenario;
  line: LineState;
  tickets: Ticket[];
  activity: Activity[];
  /** Suggested complaint text for the current line data. */
  complaintDraft: [string, string];
  setScenario: (id: ScenarioId) => void;
  /** Active demo subscriber, or null when a simulator scenario is active. */
  profileId: DemoProfileId | null;
  setProfile: (id: DemoProfileId) => void;
  /** Saves a ticket to My Requests & Fixes and returns its ID. */
  logComplaint: (summary: [string, string], opts?: { id?: string; status?: TicketStatus }) => string;
  /** Removes a cancelled ticket from My Requests. Returns false when it was not listed. */
  cancelTicket: (id: string) => boolean;
  /** Replaces a locally assigned ticket ID with the one the agent issued. */
  renameTicket: (fromId: string, toId: string) => void;
}

const Ctx = createContext<AppState | null>(null);

const stamp = () =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("offline");
  const [tickets, setTickets] = useState<Ticket[]>(SAMPLE_TICKETS);
  const [activity, setActivity] = useState<Activity[]>(SAMPLE_ACTIVITY);
  const [profileId, setProfileId] = useState<DemoProfileId | null>(null);
  const counter = useRef(0);

  const scenario = profileId ? DEMO_PROFILES[profileId] : SCENARIOS[scenarioId];
  const complaint = useMemo(() => {
    const c = complaintFor(scenario.state);
    return profileId ? { ...c, summary: diagnoseByPriority(scenario.state).draft } : c;
  }, [scenario, profileId]);

  const setScenario = useCallback((id: ScenarioId) => {
    setProfileId(null);
    setScenarioId(id);
  }, []);
  const setProfile = useCallback((id: DemoProfileId) => setProfileId(id), []);

  const ticketsRef = useRef(tickets);
  ticketsRef.current = tickets;

  const logComplaint = useCallback(
    (summary: [string, string], opts?: { id?: string; status?: TicketStatus }) => {
      const existing = ticketsRef.current.map((t) => t.id);
      const ticketId = opts?.id ?? newTicketId(existing);
      if (existing.includes(ticketId)) return ticketId;
      const date = stamp();
      const sub = scenario.state.subscriber;
      const ticket: Ticket = {
        id: ticketId,
        date,
        status: opts?.status ?? complaint.status,
        summary,
        subscriber: { name: sub.name, id: sub.id },
      };
      ticketsRef.current = [ticket, ...ticketsRef.current];
      setTickets((t) => (t.some((x) => x.id === ticketId) ? t : [ticket, ...t]));
      setActivity((a) => [
        { id: `a${++counter.current}`, date, text: `Confirmed support ticket submission (${ticketId})`, kind: "ticket" },
        ...a,
      ]);
      return ticketId;
    },
    [scenario, complaint],
  );

  const cancelTicket = useCallback((id: string) => {
    if (!ticketsRef.current.some((t) => t.id === id)) return false;
    ticketsRef.current = ticketsRef.current.filter((t) => t.id !== id);
    setTickets((t) => t.filter((x) => x.id !== id));
    setActivity((a) => [
      { id: `a${++counter.current}`, date: stamp(), text: `Cancelled support ticket (${id})`, kind: "ticket" },
      ...a,
    ]);
    return true;
  }, []);

  const renameTicket = useCallback((fromId: string, toId: string) => {
    if (fromId === toId || ticketsRef.current.some((t) => t.id === toId)) return;
    const swap = (list: Ticket[]) => list.map((t) => (t.id === fromId ? { ...t, id: toId } : t));
    ticketsRef.current = swap(ticketsRef.current);
    setTickets(swap);
  }, []);

  const value = useMemo<AppState>(
    () => ({
      scenario,
      line: scenario.state,
      tickets,
      activity,
      complaintDraft: complaint.summary,
      setScenario,
      profileId,
      setProfile,
      logComplaint,
      cancelTicket,
      renameTicket,
    }),
    [scenario, tickets, activity, complaint, setScenario, profileId, setProfile, logComplaint, cancelTicket, renameTicket],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState must be used inside AppStateProvider");
  return v;
}
