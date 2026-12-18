// AGH community plugin: deep research method for free-search.
//
// Upstream this package is the optional deep-research extension of the free-search plugin: a plain
// module exporting `freeResearchProvider`, a provider object whose `research({ query, rounds, host })`
// builds one bounded research prompt, lets the *host* run the session, and normalizes the finished
// Markdown report into a deduplicated `{ report, sources }` result. Its only durable contribution is
// the method, the prompt contract and the source extraction; the searching, fetching and writing are
// done by the calling agent with its own tools.
//
// A community plugin cannot start host model sessions, so the conversion keeps that contribution as
// two local, read-only tools plus the bundled method skill: `deep_research_plan` composes the brief,
// `deep_research_sources` turns the finished report into the source list. No external service, key or
// host capability beyond `tools` and `skills` is involved.

import { readFileSync } from 'node:fs'

import {
  MAX_ROUNDS,
  MAX_SUBAGENTS,
  buildResearchBrief,
  clampRounds,
  clampSubagents,
} from './src/prompt.mjs'
import { MAX_SOURCES, extractSources } from './src/sources.mjs'

const METHODS = readFileSync(new URL('./methods.md', import.meta.url), 'utf8').trim()

const SKILL_BODY = `# Deep research method

${METHODS}
`

// Tool parameters are TypeBox schemas: plain JSON Schema objects tagged with the TypeBox kind
// symbol. Tagging them by hand keeps this module free of runtime dependencies.
const Kind = Symbol.for('TypeBox.Kind')

const planParameters = {
  [Kind]: 'Object',
  type: 'object',
  properties: {
    topic: {
      [Kind]: 'String',
      type: 'string',
      minLength: 1,
      maxLength: 2000,
      description: 'Research topic or question the report must answer.',
    },
    rounds: {
      [Kind]: 'Integer',
      type: 'integer',
      minimum: 1,
      maximum: MAX_ROUNDS,
      default: 2,
      description: `Research round budget (1-${MAX_ROUNDS}, default 2); later rounds only fill listed gaps.`,
    },
    subagents: {
      [Kind]: 'Integer',
      type: 'integer',
      minimum: 0,
      maximum: MAX_SUBAGENTS,
      default: 0,
      description: `Parallel subagent ceiling (0-${MAX_SUBAGENTS}); 0 means the session searches by itself.`,
    },
    report: {
      [Kind]: 'String',
      type: 'string',
      description: 'Optional finished Markdown report; when present the brief carries it and its source list.',
    },
  },
  required: ['topic'],
  additionalProperties: false,
}

const sourcesParameters = {
  [Kind]: 'Object',
  type: 'object',
  properties: {
    report: {
      [Kind]: 'String',
      type: 'string',
      minLength: 1,
      description: 'Finished Markdown report to scan for inline citation links and bare URLs.',
    },
    maxSources: {
      [Kind]: 'Integer',
      type: 'integer',
      minimum: 1,
      maximum: MAX_SOURCES,
      default: MAX_SOURCES,
      description: `Maximum number of unique sources to return (1-${MAX_SOURCES}, default ${MAX_SOURCES}).`,
    },
  },
  required: ['report'],
  additionalProperties: false,
}

const planMeta = {
  isReadOnly: true,
  isDestructive: false,
  isConcurrencySafe: true,
  isOpenWorld: false,
}

const sourcesMeta = {
  isReadOnly: true,
  isDestructive: false,
  isConcurrencySafe: true,
  isOpenWorld: false,
}

function text(value) {
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] }
}

function failure(message) {
  return { content: [{ type: 'text', text: message }], isError: true }
}

export const main = {
  inject: ['tools', 'skills'],
  apply(ctx) {
    if (typeof ctx?.skills?.register === 'function') {
      ctx.skills.register({
        name: 'deep-research-method',
        description:
          'Plan 3-6 non-overlapping sub-questions, search primary sources, read pages, cross-check claims, then write one cited Markdown report with a Sources list.',
        body: SKILL_BODY,
      })
    }

    if (ctx?.tools === undefined || typeof ctx.tools.register !== 'function') return

    ctx.tools.register({
      name: 'deep_research_plan',
      description:
        'Compose a bounded deep-research brief for a topic: the method, a round budget, the subagent ceiling and the required cited-report shape. Read-only and local; run the brief with your own web_search, web_fetch and subagent tools.',
      parameters: planParameters,
      meta: planMeta,
      async execute(args) {
        try {
          const topic = typeof args?.topic === 'string' ? args.topic.trim() : ''
          if (!topic) return failure('Deep research plan failed: topic must be a non-empty string')
          const rounds = clampRounds(args?.rounds)
          const subagents = clampSubagents(args?.subagents)
          const brief = buildResearchBrief({
            topic,
            report: typeof args?.report === 'string' ? args.report : '',
            rounds,
            subagents,
            methods: METHODS,
          })
          return text({
            ...brief,
            sources: brief.report ? extractSources(brief.report) : [],
            reportShape:
              'Short 3-6 sentence answer, then evidence by sub-question, then caveats, then a `## Sources` list with one link per line.',
          })
        } catch (error) {
          return failure(`Deep research plan failed: ${error?.message ?? String(error)}`)
        }
      },
    })

    ctx.tools.register({
      name: 'deep_research_sources',
      description:
        'Extract the deduplicated source list (url, optional title) from a finished deep-research Markdown report, in citation order. Read-only and local.',
      parameters: sourcesParameters,
      meta: sourcesMeta,
      async execute(args) {
        try {
          const report = typeof args?.report === 'string' ? args.report : ''
          if (!report.trim()) return failure('Deep research sources failed: report must be a non-empty string')
          const maxSources =
            Number.isFinite(Number(args?.maxSources)) && Number(args.maxSources) > 0
              ? Math.trunc(Number(args.maxSources))
              : MAX_SOURCES
          const sources = extractSources(report, maxSources)
          return text({ sourceCount: sources.length, sources })
        } catch (error) {
          return failure(`Deep research sources failed: ${error?.message ?? String(error)}`)
        }
      },
    })
  },
}
