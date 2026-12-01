/** BuildWatch: a tracker that benchmarks builds itself, by tlafinas and Traizer. Not ours: read from its
 * public data file, credited, and never counted toward our score. Its code isn't public. */
export const BUILDWATCH = {
  name: "BuildWatch",
  authors: "tlafinas and Traizer",
  site: "https://buildwatch.online/",
  data: "https://buildwatch.online/builds.js",
}

export type BuildWatchBuild = {
  name: string
  author: string | null
  /** owner/name on GitHub, lower case. Null for a build with no public code. */
  repo: string | null
  url: string | null
  score: number
  status: string | null
  vendor: "nvidia" | "amd" | null
  /** Run through their own test on their PC; otherwise the score is their estimate. */
  verified: boolean
  updated: string | null
  desc: string | null
  details: string | null
  metrics: {
    fps: number | null
    story: number | null
    stability: number | null
    graphics: number | null
  }
  pros: string[]
  cons: string[]
  lowEnd: number | null
}

export type BuildWatchData = { updated: string | null; builds: BuildWatchBuild[] }

type Raw = Record<string, unknown>
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number.parseFloat(v) : Number.NaN
  return Number.isFinite(n) ? n : null
}
const str = (v: unknown, max = 600) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null
const date = (v: unknown) => {
  const s = str(v, 40)
  return s && Number.isFinite(Date.parse(s)) ? new Date(s).toISOString() : null
}
const lines = (v: unknown) =>
  Array.isArray(v) ? v.flatMap((x) => str(x, 300) ?? []).slice(0, 6) : []

/** owner/name from a GitHub link, lower case, or null. */
export function repoOf(url: unknown): string | null {
  const m = typeof url === "string" && url.match(/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)\/?$/i)
  return m ? m[1].toLowerCase() : null
}

/** The data file is a script that sets one global to a JSON object. Read it as JSON, never run it. */
export function parseBuildWatch(source: string): BuildWatchData | null {
  const start = source.indexOf("{", source.indexOf("BUILDWATCH_DATA"))
  const end = source.lastIndexOf("}")
  if (start < 0 || end <= start) return null
  let data: Raw
  try {
    data = JSON.parse(source.slice(start, end + 1))
  } catch {
    return null
  }
  if (!Array.isArray(data.projects)) return null
  const lowEnd = new Map(
    (Array.isArray(data.lowEndRanking) ? (data.lowEndRanking as Raw[]) : []).flatMap((r) => {
      const repo = repoOf(r.url)
      const score = num(r.score)
      return repo && score !== null ? [[repo, score] as const] : []
    })
  )
  const builds = (data.projects as Raw[]).flatMap((p): BuildWatchBuild[] => {
    const name = str(p.name, 80)
    const score = num(p.score)
    if (!name || score === null) return []
    const repo = repoOf(p.url)
    const m = (p.metrics ?? {}) as Raw
    const vendor = p.vendor === "nvidia" || p.vendor === "amd" ? p.vendor : null
    return [
      {
        name,
        author: str(p.author, 80),
        repo,
        url: repo ? `https://github.com/${repo}` : null,
        score,
        status: str(p.status, 40),
        vendor,
        verified: p.verified === true,
        updated: date(p.updated),
        desc: str(p.desc),
        details: str(p.details, 1200),
        metrics: {
          fps: num(m.fps),
          story: num(m.story),
          stability: num(m.stability),
          graphics: num(m.graphics),
        },
        pros: lines(p.pros),
        cons: lines(p.cons),
        lowEnd: repo ? (lowEnd.get(repo) ?? null) : null,
      },
    ]
  })
  return { updated: date(data.updated), builds: builds.sort((a, b) => b.score - a.score) }
}

/** Repos that moved, as BuildWatch names them, to the name our record still has. */
const RENAMED: Record<string, string> = {
  // The same repo (GitHub id 1469441675): Leonida Continued moved to ProjectLeonida and was renamed.
  "projectleonida/mandy": "ubiquitarianism/leonida",
}

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "")

/** BuildWatch's entry for one of our projects: the same repo, or for a build with no public code, the same name. */
export function buildFor(
  builds: BuildWatchBuild[],
  effort: { id: string; name: string; repo: string | null }
): BuildWatchBuild | undefined {
  const repo = effort.repo?.toLowerCase()
  if (repo) {
    const same = builds.find((b) => b.repo && (b.repo === repo || RENAMED[b.repo] === repo))
    if (same) return same
  }
  return builds.find(
    (b) =>
      !b.repo &&
      key(b.name).length >= 4 &&
      (key(effort.id).startsWith(key(b.name)) || key(effort.name).startsWith(key(b.name)))
  )
}

/** Their newest data, or null when it can't be read. */
export async function getBuildWatch(): Promise<BuildWatchData | null> {
  try {
    const res = await fetch(BUILDWATCH.data, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(8000),
    })
    return res.ok ? parseBuildWatch(await res.text()) : null
  } catch {
    return null
  }
}
