import { Trace, TraceSummary } from "./types";
import { detectAnomalies } from "./anomaly";

/**
 * Built-in demo traces, shared by the server-side in-memory store and the
 * client dashboard. The client paints these on first render so a cold
 * serverless function never leaves the Overview or Regression Diff screens
 * sitting on an empty "Loading…" state, then refreshes from /api/traces.
 *
 * code-review-agent ships with two runs on purpose: a healthy baseline and a
 * later looping run, so /compare opens on a same-agent before/after pair.
 */
export function buildSeedTraces(now: number = Date.now()): Trace[] {
  const at = (offsetMs: number) => new Date(now - offsetMs).toISOString();
  const m = 1000 * 60;

  const normal: Trace = {
    id: "trace_normal_01",
    agentName: "support-ticket-router",
    startedAt: at(12 * m),
    endedAt: at(12 * m - 3200),
    status: "success",
    steps: [
      { id: "s1", name: "classify_intent", type: "llm_call", startedAt: at(12 * m), durationMs: 620, tokens: 340, costUsd: 0.004 },
      { id: "s2", name: "lookup_customer", type: "tool_call", startedAt: at(12 * m - 620), durationMs: 210, tokens: 0, costUsd: 0 },
      { id: "s3", name: "draft_reply", type: "llm_call", startedAt: at(12 * m - 830), durationMs: 1400, tokens: 890, costUsd: 0.011 },
      { id: "s4", name: "send_reply", type: "tool_call", startedAt: at(12 * m - 2230), durationMs: 970, tokens: 0, costUsd: 0 },
    ],
  };

  const loop: Trace = {
    id: "trace_loop_02",
    agentName: "code-review-agent",
    startedAt: at(40 * m),
    endedAt: at(40 * m - 9800),
    status: "error",
    steps: [
      { id: "s1", name: "fetch_diff", type: "tool_call", startedAt: at(40 * m), durationMs: 300, tokens: 0, costUsd: 0 },
      { id: "s2", name: "search_codebase", type: "tool_call", startedAt: at(40 * m - 300), durationMs: 450, tokens: 0, costUsd: 0.001 },
      { id: "s3", name: "search_codebase", type: "tool_call", startedAt: at(40 * m - 750), durationMs: 460, tokens: 0, costUsd: 0.001 },
      { id: "s4", name: "search_codebase", type: "tool_call", startedAt: at(40 * m - 1210), durationMs: 455, tokens: 0, costUsd: 0.001 },
      { id: "s5", name: "search_codebase", type: "tool_call", startedAt: at(40 * m - 1665), durationMs: 470, tokens: 0, costUsd: 0.001, error: "tool call repeated without new arguments" },
    ],
  };

  const costSpike: Trace = {
    id: "trace_cost_03",
    agentName: "doc-rag-assistant",
    startedAt: at(5 * m),
    endedAt: at(5 * m - 6100),
    status: "success",
    steps: [
      { id: "s1", name: "embed_query", type: "llm_call", startedAt: at(5 * m), durationMs: 180, tokens: 60, costUsd: 0.001 },
      { id: "s2", name: "vector_search", type: "tool_call", startedAt: at(5 * m - 180), durationMs: 90, tokens: 0, costUsd: 0 },
      { id: "s3", name: "summarize_context", type: "llm_call", startedAt: at(5 * m - 270), durationMs: 5200, tokens: 42000, costUsd: 0.63 },
      { id: "s4", name: "final_answer", type: "llm_call", startedAt: at(5 * m - 5470), durationMs: 630, tokens: 1100, costUsd: 0.014 },
    ],
  };

  const running: Trace = {
    id: "trace_running_04",
    agentName: "issue-triage-agent",
    startedAt: at(15 * 1000),
    status: "running",
    steps: [
      { id: "s1", name: "fetch_issue", type: "tool_call", startedAt: at(15 * 1000), durationMs: 240, tokens: 0, costUsd: 0 },
      { id: "s2", name: "classify_priority", type: "llm_call", startedAt: at(15 * 1000 - 240), durationMs: 810, tokens: 410, costUsd: 0.005 },
    ],
  };

  // Healthy code-review-agent run, older than the looping trace_loop_02.
  // Serves as the Before side of the default Regression Diff pair.
  const codeReviewBaseline: Trace = {
    id: "trace_baseline_05",
    agentName: "code-review-agent",
    startedAt: at(55 * m),
    endedAt: at(55 * m - 3000),
    status: "success",
    steps: [
      { id: "s1", name: "fetch_diff", type: "tool_call", startedAt: at(55 * m), durationMs: 280, tokens: 0, costUsd: 0 },
      { id: "s2", name: "search_codebase", type: "tool_call", startedAt: at(55 * m - 280), durationMs: 410, tokens: 0, costUsd: 0.001 },
      { id: "s3", name: "search_codebase", type: "tool_call", startedAt: at(55 * m - 690), durationMs: 395, tokens: 0, costUsd: 0.001 },
      { id: "s4", name: "generate_review", type: "llm_call", startedAt: at(55 * m - 1085), durationMs: 1450, tokens: 1180, costUsd: 0.018 },
      { id: "s5", name: "post_review_comment", type: "tool_call", startedAt: at(55 * m - 2535), durationMs: 465, tokens: 0, costUsd: 0 },
    ],
  };

  return [normal, loop, costSpike, running, codeReviewBaseline];
}

export function summarizeTrace(trace: Trace): TraceSummary {
  const totalTokens = trace.steps.reduce((sum, s) => sum + s.tokens, 0);
  const totalCostUsd = trace.steps.reduce((sum, s) => sum + s.costUsd, 0);
  const durationMs = trace.endedAt
    ? new Date(trace.endedAt).getTime() - new Date(trace.startedAt).getTime()
    : Date.now() - new Date(trace.startedAt).getTime();

  return {
    id: trace.id,
    agentName: trace.agentName,
    startedAt: trace.startedAt,
    status: trace.status,
    durationMs,
    totalTokens,
    totalCostUsd,
    stepCount: trace.steps.length,
    anomalies: detectAnomalies(trace),
  };
}
