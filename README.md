# agh-free-search-research-deepresearch

Deep research method for AGH, converted from the optional deep-research extension of the
free-search plugin family. The method lives in the plugin; the **calling agent** runs the research
session with its own `web_search`, `web_fetch` and subagent tools, then hands the finished report
back for source normalization. No external research API, model key or extra host capability is
involved.

## Surfaces

| Surface | Name | Kind |
|---|---|---|
| Tool | `deep_research_plan` | read-only, local |
| Tool | `deep_research_sources` | read-only, local |
| Skill | `deep-research-method` | bundled `methods.md` |

### `deep_research_plan`

| Argument | Type | Default | Meaning |
|---|---|---|---|
| `topic` | string (required) | — | Research topic or question the report must answer |
| `rounds` | integer 1-10 | 2 | Research round budget; later rounds only fill listed gaps |
| `subagents` | integer 0-8 | 0 | Parallel subagent ceiling; 0 means the session searches by itself |
| `report` | string | — | Optional finished report; the brief then also carries its source list |

Returns the composed research brief: the method, the execution constraints, the required cited-report
shape and — when a report is supplied — the normalized `sources` list.

### `deep_research_sources`

| Argument | Type | Default | Meaning |
|---|---|---|---|
| `report` | string (required) | — | Finished Markdown report to scan |
| `maxSources` | integer 1-50 | 50 | Maximum number of unique sources |

Extracts inline citation links first, then bare URLs, deduplicated by URL in citation order. Trailing
punctuation is trimmed; non-HTTP(S) links are dropped.

### `deep-research-method` skill

Bundles the eight-step method: plan 3-6 non-overlapping sub-questions, search primary sources, read
pages, cross-check claims, use subagents only for evidence gathering, fill gaps in rounds, write one
inline-cited report ending in `## Sources`, and match the topic's language.

## Typical loop

1. `deep_research_plan({ topic, rounds: 3, subagents: 4 })` — get the brief.
2. Run the brief: plan sub-questions, search, fetch pages, dispatch evidence-only subagents, wait for all
   of them.
3. Write the Markdown report with inline `[source](url)` citations and a `## Sources` section.
4. `deep_research_sources({ report })` — get the deduplicated source list to persist or return.

## License

MIT
