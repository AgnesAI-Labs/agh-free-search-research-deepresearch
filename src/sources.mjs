// Report source extraction: links from the finished Markdown report, in order, deduplicated by URL.
// Kept byte-compatible with the upstream provider so the persisted source list does not change shape.

export const MAX_SOURCES = 50

export function extractSources(report, maxSources = MAX_SOURCES) {
  const text = String(report ?? "")
  const limit = Number.isFinite(Number(maxSources)) && Number(maxSources) > 0 ? Math.trunc(Number(maxSources)) : MAX_SOURCES
  const out = []
  const seen = new Set()
  const add = (url, title) => {
    const clean = String(url ?? "")
      .trim()
      .replace(/[),.;]+$/, "")
    if (!/^https?:\/\//i.test(clean) || seen.has(clean)) return
    seen.add(clean)
    out.push({ url: clean, ...(title ? { title: String(title).trim() } : {}) })
  }
  for (const match of text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) add(match[2], match[1])
  for (const match of text.matchAll(/(?<![(<\[])(https?:\/\/[^\s<>)"'\]]+)/g)) add(match[1])
  return out.slice(0, limit)
}
