// Research brief composition: the method lives here, the host agent runs the session.
//
// Upstream this package is the optional deep-research extension of free-search: a provider object
// (`freeResearchProvider.research({ query, rounds, host, signal })`) whose whole job is to build one
// bounded research prompt, hand it to a host-run session, and normalize the finished Markdown report
// into a source list. A community plugin cannot start host model sessions, so the conversion keeps
// the method, the prompt contract and the source normalization as local, read-only tools: the calling
// AGH agent executes the plan with its own search, fetch and subagent tools.

export const DEFAULT_ROUNDS = 2
export const MAX_ROUNDS = 10
export const MAX_SUBAGENTS = 8
export const MAX_SOURCES = 50

/** Clamp a round budget into the 1-10 range the method can use; invalid input falls back to 2. */
export function clampRounds(rounds) {
  const value = Number(rounds)
  if (!Number.isFinite(value) || value <= 0) return DEFAULT_ROUNDS
  return Math.max(1, Math.min(MAX_ROUNDS, Math.trunc(value)))
}

/** Clamp the parallel subagent ceiling into 0-8; 0 means the research session searches alone. */
export function clampSubagents(subagents) {
  const value = Number(subagents)
  if (!Number.isFinite(value) || value <= 0) return 0
  return Math.max(0, Math.min(MAX_SUBAGENTS, Math.trunc(value)))
}

/**
 * Build the single research prompt handed to the running agent: the topic, the method, and the
 * execution constraints (round budget, subagent ceiling, citation and report shape).
 */
export function buildResearchPrompt(topic, rounds, subagents, methods) {
  const n = clampSubagents(subagents)
  const r = clampRounds(rounds)
  const lines = [
    "# Deep research task",
    "",
    `Topic: ${topic}`,
    "",
    "Follow this method:",
    String(methods ?? "").trim(),
    "",
    "Execution constraints:",
    `- This run has ${r} round(s). Round 1 must answer the sub-questions; later rounds only fill the gaps you list after the previous round.`,
    n > 0
      ? `- You may dispatch up to ${n} subagents in parallel, one per sub-question. Use the host's subagent tool if it is available; each subagent gathers evidence and returns a short brief with URLs, never the final report.`
      : "- Do not dispatch subagents; do the searches yourself, sequentially or with the host's parallel search tool.",
    "- Wait for every dispatched subagent to return before writing or revising the report.",
    "- Search with web_search, read pages with web_fetch, and do not invent facts or URLs.",
    "- Return exactly one Markdown report. Start with a 3-6 sentence answer, then evidence by sub-question, then caveats, then a `## Sources` section with one link per line.",
    "- Cite claims inline as [source](url). Write in the language of the topic.",
    "",
    "Do not ask follow-up questions; if something cannot be verified, say so in the report.",
  ]
  return lines.join("\n")
}

/**
 * Normalize a finished report into its brief envelope: the report text, the prompt that produced it,
 * the budgets in force, and the source list the caller can persist.
 */
export function buildResearchBrief({ topic, report, rounds, subagents, methods } = {}) {
  const cleanTopic = String(topic ?? "").trim()
  if (cleanTopic === "") throw new Error("deep research requires a non-empty topic")
  const cleanReport = String(report ?? "").trim()
  return {
    topic: cleanTopic,
    rounds: clampRounds(rounds),
    subagents: clampSubagents(subagents),
    prompt: buildResearchPrompt(cleanTopic, rounds, subagents, methods),
    ...(cleanReport ? { report: cleanReport } : {}),
  }
}
