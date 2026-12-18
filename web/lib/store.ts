import { Trace, TraceSummary } from "./types";
import { buildSeedTraces, summarizeTrace } from "./seed";

// In-memory store for the demo. Serverless functions may reset this between
// cold starts, which is fine for a hackathon demo since seedTraces() always
// repopulates baseline data. For a real deployment, swap this module's
// functions for calls to Postgres/Supabase — the API route contracts
// (GET/POST /api/traces) stay the same.
const traces: Map<string, Trace> = new Map();

function seedTraces() {
  if (traces.size > 0) return;
  for (const t of buildSeedTraces()) {
    traces.set(t.id, t);
  }
}

export function listTraceSummaries(): TraceSummary[] {
  seedTraces();
  return Array.from(traces.values())
    .map(summarizeTrace)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
}

export function getTrace(id: string): Trace | undefined {
  seedTraces();
  return traces.get(id);
}

export function ingestTrace(trace: Trace): void {
  seedTraces();
  traces.set(trace.id, trace);
}
