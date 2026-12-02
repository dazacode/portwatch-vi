/** ViceLauncher: a community launcher for the ports, by LuckyHead11. Not ours, so everything here is
 * read from its own public board and repo, credited, and never counted toward our score. */
export const VICE = {
  name: "ViceLauncher",
  author: "LuckyHead11",
  repo: "LuckyHead11/ViceLauncher",
  github: "https://github.com/LuckyHead11/ViceLauncher",
  site: "https://luckyhead11.github.io/ViceLauncher/",
  privacy: "https://luckyhead11.github.io/ViceLauncher/privacy.html",
  api: "https://vice.kirbybirdies.com",
}

const REVALIDATE = 300

/** The board's own words for a verdict, one to five. */
export const VERDICTS = ["Broken", "Poor", "Playable", "Good", "Great"] as const
/** How far a run got, furthest last. */
export const REACHED: Record<string, string> = {
  menu: "menu only",
  prologue: "prologue",
  ingame: "in-game",
  mission: "missions",
}
const REACH_ORDER = Object.keys(REACHED)
export const ISSUES: Record<string, string> = {
  crash: "crashes",
  fps: "very low fps",
  stutter: "stutter",
  black: "black screen",
  missing: "missing faces",
  stretched: "stretched shapes",
  lighting: "lighting",
  audio: "audio",
  controller: "controller",
  loading: "stuck loading",
}

export type VicePort = {
  id: string
  name: string
  gpu: string | null
  playing: number
  reviews: number
  /** Mean of its reviews out of five, null with none. */
  verdict: number | null
  avgFps: number | null
  /** The furthest stage any review reached. */
  reached: string | null
  /** Issue words, most reported first. */
  issues: { label: string; count: number }[]
  lastReview: string | null
  /** The board's own score for it, which it takes from BuildWatch. Not ours. */
  score: number | null
  linux: { name: string; count: number }[]
}

export type ViceReview = {
  port: string
  name: string
  verdict: number
  fps: number | null
  reached: string | null
  issues: string[]
  gpu: string | null
  cpu: string | null
  ramGb: number | null
  at: string
}

export type ViceBoard = {
  at: string
  online: number
  installs: number
  playing: number
  windows: { online: number; installs: number }
  linux: { online: number; installs: number }
  reviews: number
  ports: VicePort[]
  recent: ViceReview[]
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 120) : null)
const iso = (epoch: unknown) => {
  const n = num(epoch)
  return n === null ? null : new Date(n * 1000).toISOString()
}
const counts = (v: unknown) =>
  v && typeof v === "object"
    ? Object.entries(v as Record<string, unknown>).flatMap(([k, n]) =>
        typeof n === "number" && n > 0 ? [{ key: k, count: n }] : []
      )
    : []

type Raw = Record<string, unknown>

function port(p: Raw): VicePort | null {
  const id = str(p.id)
  if (!id) return null
  const reached = counts(p.stages)
    .map((s) => s.key)
    .filter((k) => k in REACHED)
    .sort((a, b) => REACH_ORDER.indexOf(b) - REACH_ORDER.indexOf(a))[0]
  return {
    id,
    name: str(p.name) ?? id,
    gpu: str(p.gpu),
    playing: num(p.playing) ?? 0,
    reviews: num(p.reviews) ?? 0,
    verdict: num(p.verdict),
    avgFps: num(p.avg_fps),
    reached: reached ?? null,
    issues: counts(p.issues)
      .filter((i) => i.key in ISSUES)
      .sort((a, b) => b.count - a.count)
      .map((i) => ({ label: ISSUES[i.key], count: i.count })),
    lastReview: iso(p.last_review),
    score: num(p.score),
    linux: Array.isArray(p.distros)
      ? (p.distros as Raw[]).flatMap((d) => {
          const name = str(d.name)
          const count = num(d.count)
          return name && count ? [{ name, count }] : []
        })
      : [],
  }
}

function review(r: Raw, names: Map<string, string>): ViceReview | null {
  const id = str(r.port)
  const verdict = num(r.verdict)
  const at = iso(r.at)
  if (!id || !verdict || !at) return null
  const reached = str(r.reached)
  return {
    port: id,
    name: names.get(id) ?? str(r.name) ?? id,
    verdict,
    fps: num(r.fps),
    reached: reached && reached in REACHED ? reached : null,
    issues: Array.isArray(r.issues)
      ? r.issues.flatMap((i) => (typeof i === "string" && i in ISSUES ? [ISSUES[i]] : []))
      : [],
    gpu: str(r.gpu),
    cpu: str(r.cpu),
    ramGb: num(r.ram_gb),
    at,
  }
}

/** The live board, or null when it can't be read. Download links on it are left out on purpose. */
export async function getViceBoard(): Promise<ViceBoard | null> {
  try {
    const res = await fetch(`${VICE.api}/api/board`, {
      next: { revalidate: REVALIDATE },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const b = (await res.json()) as Raw
    const generated = iso(b.generated_at)
    if (!generated || !Array.isArray(b.ports)) return null
    const ports = (b.ports as Raw[]).flatMap((p) => port(p) ?? [])
    const names = new Map(ports.map((p) => [p.id, p.name]))
    const sys = (b.systems ?? {}) as Record<string, Raw>
    const side = (s?: Raw) => ({ online: num(s?.online) ?? 0, installs: num(s?.installs) ?? 0 })
    return {
      at: generated,
      online: num(b.online) ?? 0,
      installs: num(b.installs) ?? 0,
      playing: num(b.playing) ?? 0,
      windows: side(sys.windows),
      linux: side(sys.linux),
      reviews: num((b.reviews as Raw | undefined)?.total) ?? 0,
      ports,
      recent: Array.isArray(b.recent)
        ? (b.recent as Raw[]).flatMap((r) => review(r, names) ?? []).slice(0, 10)
        : [],
    }
  } catch {
    return null
  }
}

/** Stars, licence and the newest release, from GitHub. */
export async function getViceRepo(): Promise<{
  stars: number | null
  license: string | null
  pushedAt: string | null
  release: { tag: string; at: string } | null
}> {
  const get = (path: string) =>
    fetch(`https://api.github.com/repos/${VICE.repo}${path}`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    }).then((r) => (r.ok ? r.json() : null))
  try {
    const [repo, latest] = await Promise.all([get(""), get("/releases/latest")])
    return {
      stars: num(repo?.stargazers_count),
      license: str(repo?.license?.spdx_id) ?? str(repo?.license?.name),
      pushedAt: str(repo?.pushed_at),
      release: latest?.tag_name ? { tag: latest.tag_name, at: latest.published_at } : null,
    }
  } catch {
    return { stars: null, license: null, pushedAt: null, release: null }
  }
}

/** The board's entry for one of our projects: the same id, or its GPU variants (whiplash-amd and
 * whiplash-nvidia for whiplash) taken together. */
/** Board ids that name a different build than our project with that id: board id to ours. */
const BOARD_IDS: Record<string, string> = {
  // The board's victory-amd is eikkapine's build; our victory-amd is JoshuuDev's.
  "victory-amd": "victory-amd-eikkapine",
}
const ours = (p: VicePort) => BOARD_IDS[p.id] ?? p.id

export function portFor(ports: VicePort[], id: string): VicePort | undefined {
  const same = ports.find((p) => ours(p) === id)
  if (same) return same
  const parts = ports.filter((p) => !(p.id in BOARD_IDS) && p.id.startsWith(`${id}-`))
  if (parts.length === 0) return undefined
  const reviews = parts.reduce((n, p) => n + p.reviews, 0)
  const mean = (pick: (p: VicePort) => number | null) => {
    const rated = parts.filter((p) => pick(p) !== null && p.reviews > 0)
    const n = rated.reduce((sum, p) => sum + p.reviews, 0)
    return n === 0 ? null : rated.reduce((sum, p) => sum + (pick(p) ?? 0) * p.reviews, 0) / n
  }
  const issues = new Map<string, number>()
  for (const p of parts)
    for (const i of p.issues) issues.set(i.label, (issues.get(i.label) ?? 0) + i.count)
  const reached = parts
    .map((p) => p.reached)
    .filter((r): r is string => r !== null)
    .sort((a, b) => REACH_ORDER.indexOf(b) - REACH_ORDER.indexOf(a))[0]
  return {
    ...parts[0],
    id,
    name: parts[0].name.replace(/\s*\(.*\)$/, ""),
    gpu: parts.length > 1 ? null : parts[0].gpu,
    playing: parts.reduce((n, p) => n + p.playing, 0),
    reviews,
    verdict: mean((p) => p.verdict),
    avgFps: mean((p) => p.avgFps),
    reached: reached ?? null,
    issues: [...issues]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count),
    lastReview:
      parts
        .map((p) => p.lastReview)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null,
    score: null,
    linux: parts.flatMap((p) => p.linux),
  }
}

export const verdictWord = (v: number) => VERDICTS[Math.min(4, Math.max(0, Math.round(v) - 1))]
