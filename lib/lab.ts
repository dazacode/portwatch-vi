/**
 * PortWatch Lab: upstream's testers run the builds on their own PCs and report what they got, at one
 * standard (1440p upscaled to a 4K output, no frame generation). Upstream publishes the totals in
 * data/community.json, and its mod catalogue in data/mods.json. We read both live, as with the tracker,
 * and fall back to the copies upstream-sync.yml keeps. Reports are sent on upstream's own site.
 */
import localLab from "@/data/community.json"
import localMods from "@/data/mods.json"
import { loadData } from "@/lib/data"
import { SOURCE } from "@/lib/site"
import { getUpstreamFile } from "@/lib/upstream"

/** Fewer reports than this and a build's Lab score isn't what it is ranked by. */
export const MIN_REPORTS = 5

/** Where testers send reports and like mods. Upstream's pages, never ours. */
export const LAB_URL = `${SOURCE.site}lab/`
export const MODS_URL = `${SOURCE.site}mods/`

export type LabGta = Partial<
  Record<
    "loads" | "boots" | "menu" | "world" | "playable" | "render" | "fps" | "vramGb" | "ramGb",
    number
  >
>

export type LabMode = {
  score: number
  fps?: number
  render?: number
  gta: LabGta
  lab: { score: number; reached: string; playable: boolean; tracks?: Record<string, number> }
  testers: number
  reports: number
  withEvidence: number
  fpsRange: [number, number] | null
  worksShare: number | null
  crashesPerHour: number | null
  byVendor?: Record<string, { reports: number; fps: number | null }>
  byOs?: Record<string, { reports: number; fps: number | null }>
}

export type LabBuild = Omit<LabMode, "score" | "fps" | "render"> & {
  name: string
  repo: string | null
  effortId: string | null
  status: string
  /** The ray-tracing mode the main numbers are for. */
  rt: "on" | "off"
  features?: Record<string, number>
  memoryAtLeast?: { vram: boolean; ram: boolean }
  modes?: Partial<Record<"on" | "off", LabMode>>
}

export type LabFile = {
  updated: string
  reference: string
  totals: { testers: number; reports: number }
  builds: Record<string, LabBuild>
}

/** What a project carries from the Lab, with the key upstream files it under. */
export type LabResult = LabBuild & { key: string }

export type Mod = {
  id: string
  name: string
  repo: string
  category: string
  also: string[]
  listedAt: string
  likes: number
  works: { build: string; name: string; yes: number; n: number }[]
  trending: number
  today: number
  stale: boolean
  gh: {
    description: string
    lead: string | null
    stars: number
    forks: number
    pushedAt: string | null
    createdAt: string | null
    licence: string | null
    language: string | null
    archived: boolean
    release: { tag: string; at: string } | null
  }
}

export type ModsFile = {
  updated: string
  pick: { id: string; day: string } | null
  testers: number
  mods: Mod[]
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null

export function isLabFile(v: unknown): v is LabFile {
  if (!isObject(v) || typeof v.updated !== "string" || !isObject(v.builds)) return false
  // A build held back from testing has no results yet, so only its name and counts are asked of it.
  return Object.values(v.builds).every(
    (b) => isObject(b) && typeof b.name === "string" && typeof b.reports === "number"
  )
}

export function isModsFile(v: unknown): v is ModsFile {
  return (
    isObject(v) &&
    typeof v.updated === "string" &&
    Array.isArray(v.mods) &&
    v.mods.every(
      (m) => isObject(m) && typeof m.id === "string" && typeof m.repo === "string" && isObject(m.gh)
    )
  )
}

export async function getLab(): Promise<LabFile> {
  return (
    (await getUpstreamFile<LabFile>("data/community.json", isLabFile)) ??
    (await loadData("community.json", localLab as unknown as LabFile))
  )
}

export async function getMods(): Promise<ModsFile> {
  return (
    (await getUpstreamFile<ModsFile>("data/mods.json", isModsFile)) ??
    (await loadData("mods.json", localMods as unknown as ModsFile))
  )
}

/** What a shown score is: the Lab's, from how many testers, or our own review of the project's claims. */
export const scoreBasis = (
  s: { tested: boolean; lab: { testers: number } | null },
  short = false
) =>
  s.tested && s.lab
    ? short
      ? `${s.lab.testers.toLocaleString("en")} testers`
      : `Lab score, ${s.lab.testers.toLocaleString("en")} testers`
    : short
      ? "our review"
      : "Our review of its claims"

/** A Lab build counts toward the ranking once it has enough reports and a score. */
export const isTested = (lab: Pick<LabBuild, "reports" | "lab"> | null | undefined) =>
  Boolean(lab && lab.reports >= MIN_REPORTS && Number.isFinite(lab.lab?.score))

/**
 * Lab builds the Lab files under another name than ours. Upstream's own effortId wins over these, then
 * the repo, then this list, then the same id.
 */
export const LAB_ALIASES: Record<string, string> = {
  // VIctory-NVIDIA's code came back on Codeberg as Darner (our change line of 2026-12-02).
  darner: "victory-nvidia",
}

const fold = (s: string | null | undefined) => (s ?? "").trim().toLowerCase()

type Matchable = { id: string; repo: string | null; mirror?: string | null }

/**
 * Which of our projects each Lab build is. Each project takes at most one build, and each build goes to at
 * most one project. Returns the matches, and the builds no project took.
 */
export function matchLab<E extends Matchable>(efforts: E[], lab: LabFile) {
  const byId = new Map(efforts.map((e) => [e.id, e]))
  const taken = new Map<string, LabResult>()
  const rest: LabResult[] = []
  // Only builds with results: one held back from testing has none.
  const keys = Object.keys(lab.builds).filter((k) => {
    const b = lab.builds[k] as Partial<LabBuild>
    return isObject(b.gta) && isObject(b.lab)
  })
  const take = (key: string, effort: E | undefined) => {
    if (!effort || taken.has(effort.id)) return false
    taken.set(effort.id, { ...lab.builds[key], key })
    return true
  }
  const repoOf = new Map<string, E>()
  for (const e of efforts) {
    for (const r of [e.repo, e.mirror]) if (r && !repoOf.has(fold(r))) repoOf.set(fold(r), e)
  }
  const matched = new Set<string>()
  // Stronger evidence first, so a weak match can't take a project a strong one needs.
  const passes: ((key: string, b: LabBuild) => E | undefined)[] = [
    (_, b) => (b.effortId ? byId.get(b.effortId) : undefined),
    (_, b) => (b.repo ? repoOf.get(fold(b.repo)) : undefined),
    (key) => (LAB_ALIASES[key] ? byId.get(LAB_ALIASES[key]) : undefined),
    (key, b) => {
      const e = byId.get(key)
      // The same id names the same build only if neither side has a repo that says otherwise.
      return e && (!e.repo || !b.repo || fold(e.repo) === fold(b.repo)) ? e : undefined
    },
  ]
  for (const pass of passes) {
    for (const key of keys) {
      if (matched.has(key)) continue
      if (take(key, pass(key, lab.builds[key]))) matched.add(key)
    }
  }
  for (const key of keys) if (!matched.has(key)) rest.push({ ...lab.builds[key], key })
  return { taken, rest }
}

const round1 = (n: number) => Math.round(n * 10) / 10
const pct = (n: number) => `${Math.round(n * 100)}%`

/** One plain paragraph on what the Lab found, for a build we list only because the Lab tests it. */
export function labSummary(b: LabBuild) {
  const parts = [
    // Not by name: summaries pass through lib/hide.ts, which drops sentences that name upstream.
    `${b.name} is tested in the Lab: ${b.testers.toLocaleString("en")} testers sent ${b.reports.toLocaleString("en")} reports.`,
  ]
  if (b.gta.fps)
    parts.push(
      `About ${round1(b.gta.fps)} fps at the Lab's standard settings, ray tracing ${b.rt}.`
    )
  if (b.worksShare != null) parts.push(`It ran for ${pct(b.worksShare)} of them.`)
  return parts.join(" ")
}

/**
 * A Lab build we don't list joins the standings once testers got it into the game world. One that stops
 * before that for everyone would only fill the bottom of the list.
 */
export const isWorthListing = (b: LabBuild) =>
  b.status === "testing" &&
  isTested(b) &&
  (b.lab.reached === "world" || b.lab.reached === "playable")

/** Builds in the Lab that we don't list, as projects, so the ranking can hold them. */
export function labEffort(b: LabResult, usedIds: Set<string>) {
  const id = usedIds.has(b.key) ? `lab-${b.key}` : b.key
  const g = b.gta
  return {
    id,
    name: b.name,
    repo: b.repo?.includes("/") ? b.repo : null,
    tier: "tracked" as const,
    summary: labSummary(b),
    blockers: [] as string[],
    highlights: [] as string[],
    verification: "lab",
    basedOn: [] as string[],
    findings: [] as { text: string; url?: string }[],
    // An unlisted private build isn't asked for basedOn or evidence: the Lab's reports are the evidence.
    evidence: "PortWatch Lab reports",
    gta: {
      loads: g.loads ?? 0,
      boots: g.boots ?? 0,
      menu: g.menu ?? 0,
      world: g.world ?? 0,
      playable: g.playable ?? 0,
      fps: g.fps ?? 0,
    },
    stats: {},
    labOnly: true,
  }
}
