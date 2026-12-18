import { Trace, TraceSummary } from "./types";
import { buildSeedTraces, summarizeTrace } from "./seed";

// In-memory store for the demo. Serverless functions may reset this between
// cold starts, which is fine for a hackathon demo since seedTraces() always
// repopulates baseline data. For a real deployment, swap this module's
// functions for calls to Postgres/Supabase — the API route contracts
// (GET/POST /api/traces) stay the same.
const traces: Map<string, Trace> = new Map();

// A demo trace that is "still running" would otherwise keep growing its
// duration for as long as one serverless instance stays warm ("running 40m"
// on a fake agent), which also drags the Overview average up. Keep it pinned
// to the last 15 seconds on every read.
const RUNNING_WINDOW_MS = 15 * 1000;

function withFreshRunningTrace(trace: Trace): Trace {
  if (trace.status !== "running") return trace;
  const shift = Date.now() - RUNNING_WINDOW_MS - new Date(trace.startedAt).getTime();
  if (shift <= 0) return trace;
  const move = (iso: string) =>
    new Date(new Date(iso).getTime() + shift).toISOString();
  return {
    ...trace,
    startedAt: move(trace.startedAt),
    steps: trace.steps.map((s) => ({ ...s, startedAt: move(s.startedAt) })),
  };
}

function seedTraces() {
  if (traces.size > 0) return;
  for (const t of buildSeedTraces()) {
    traces.set(t.id, t);
  }
}

export function listTraceSummaries(): TraceSummary[] {
  seedTraces();
  return Array.from(traces.values())
    .map((t) => summarizeTrace(withFreshRunningTrace(t)))
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}

export function getTrace(id: string): Trace | undefined {
  seedTraces();
  const trace = traces.get(id);
  return trace ? withFreshRunningTrace(trace) : undefined;
}

export function ingestTrace(trace: Trace): void {
  seedTraces();
  traces.set(trace.id, trace);
}
