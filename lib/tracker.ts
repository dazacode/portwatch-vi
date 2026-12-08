import localActivity from "@/data/activity.json"
import localChannels from "@/data/channels.json"
import localEvidence from "@/data/evidence.json"
import localMilestones from "@/data/milestones.json"
import localNews from "@/data/news.json"
import localOverrides from "@/data/overrides.json"
import localTracker from "@/data/tracker.json"
import { loadData } from "@/lib/data"
import { plainTitle } from "@/lib/format"
import { type Gpu, gpusOf } from "@/lib/gpu"
import { hideInActivity, hideInNews, hideInTracker, isHidden } from "@/lib/hide"
import {
  getLab,
  isTested,
  isWorthListing,
  type LabFile,
  type LabResult,
  labEffort,
  matchLab,
} from "@/lib/lab"
import { LADDER } from "@/lib/ladder"
import type { Channel } from "@/lib/live/types"
import type { Milestone } from "@/lib/milestones"
import { applyOverrides } from "@/lib/overrides.mjs"
import { rate } from "@/lib/rating.mjs"
import { repoUrl } from "@/lib/repo.mjs"
import { isPrivateBuild, overall, scoreEffort } from "@/lib/scoring.mjs"
import { goalsOf, stageLabel, stageOf, stageRank } from "@/lib/stages.mjs"
import { getUpstream } from "@/lib/upstream"
import { seenOutside, verify } from "@/lib/verification.mjs"

export type Effort = {
  id: string
  name: string
  repo: string | null
  tier: "tracked" | "watchlist"
  summary: string
  blockers: string[]
  verification: string
  /** Concrete observations from the newest footage, each with its source. */
  findings?: { text: string; url?: string }[]
  /** Where the findings above come from. */
  findingsSource?: string
  /** The code is private for now, but the project says it will publish it once the build is out. */
  publicLater?: boolean
  /** Graphics cards it has run on, main one first. Missing when nobody has said. */
  gpu?: string[]
  /** What upstream scores it, before our findings. Null when upstream doesn't list it. */
  sourceScore?: number | null
  nuked?: { at: string; note: string }
  /** Ours: a fork or unchanged mirror that keeps the code public when its own repo is gone. */
  mirror?: string | null
  /** A link for each thing a goal needs shown. Ours; upstream's `proof` is something else. */
  goalProof?: Partial<Record<"fps" | "render" | "story", string | null>>
  gta: Record<"loads" | "boots" | "menu" | "world" | "playable" | "fps", number>
  /** What PortWatch Lab's testers found, when the Lab tests it. */
  lab?: LabResult | null
  /** Listed only because the Lab tests it: nobody here has reviewed it. */
  labOnly?: boolean
  stats: {
    stars?: number
    commits7d?: number | null
    missing?: boolean
    missingStatus?: number
    createdAt?: string
    pushedAt?: string
    archived?: boolean
  }
}

export type Evidence = {
  effortId: string
  kind: "challenge" | "tester" | "contributor" | "free" | "rule"
  outcome: "reached" | "failed"
  stage: string
  quote: string
  commit: string | null
  gpu: string | null
  url: string
  at: string
  by: string
}

export type StageCheck = {
  stage: string
  confidence: number
  people: number
  failures: number
  verified: boolean
}

export type FeedItem = {
  id: string
  title: string
  url: string
  outlet: string
  date: string
  via: string
  category: string
  score?: number
}

export type NewsFile = { updated: string | null; items: FeedItem[] }

export type ActivityCommit = {
  projectId: string | null
  repo: string
  sha: string
  message: string
  author: string
  at: string
  url: string
}

export type PullRequest = {
  projectId: string | null
  repo: string
  number: number
  title: string
  state: "open" | "merged" | "closed"
  draft: boolean
  author: string
  at: string
  url: string
}

export type PublicRepo = {
  repo: string
  description: string
  stars: number
  pushedAt: string
  language: string | null
  url: string
}

export type ProjectActivity = {
  openPrs: number
  commits: ActivityCommit[]
  pulls: PullRequest[]
}

export type Activity = {
  updated: string | null
  projects: Record<string, ProjectActivity>
  feed: (PullRequest | ActivityCommit)[]
  discovered: PublicRepo[]
}

export type NewsArticle = {
  id: string
  date: string
  /** When it went up. Older articles only have the day. */
  publishedAt?: string
  category: string
  title: string
  dek: string
  body: string[]
  sources: { outlet: string; title: string; url: string }[]
  image: string | null
  by: string
}

/** The Xbox build's executable: a countdown until it is out, a count up from then on. */
export type Exe = {
  status: string
  expected?: string
  expectedAt?: string
  releasedAt?: string
  source?: string
}

export type Tracker = {
  updated: string
  exe: Exe
  efforts: Effort[]
  news: NewsArticle[]
  changes: { date: string; kind: string; text: string }[]
  headlines: { title: string; outlet: string; link: string; date: string }[]
  dmca: { url: string; date: string; repoCount: number; gta6: boolean; tracked: string[] }[]
  flagged: { id: string; pattern: string; reason: string }[]
  scout: { lastRun: string }
  /** The project we place first ourselves, then the ones right behind it, in order. Always marked. */
  pick?: {
    id: string
    at: string
    reason: string
    next?: { id: string; at: string; reason: string }[]
  } | null
}

type Overrides = {
  patches: object[]
  added: object[]
  news?: object[]
  ignored?: object[]
  decided?: string[]
  removedNews?: string[]
  /** `pw pick clear` leaves null. */
  pick?: object | null
}

/**
 * Each project with what the Lab found for it, and every Lab build testers got into the game that we
 * don't list, as a project of its own. Repos we ignored by hand or flagged stay out.
 */
export function withLab(tracker: Tracker, lab: LabFile): Tracker {
  const { taken, rest } = matchLab(tracker.efforts, lab)
  // The scout's own guesses (`auto`) don't outweigh hundreds of testers; a person's call or a flag does.
  const { ignored = [], ...others } = tracker as Tracker & { ignored?: { auto?: boolean }[] }
  const rejected = rejectedRepos({ ...others, ignored: ignored.filter((i) => !i.auto) })
  const ids = new Set(tracker.efforts.map((e) => e.id))
  const extra = rest
    .filter(isWorthListing)
    .filter((b) => !(b.repo && rejected.has(b.repo.toLowerCase())))
    .map((b) => {
      const effort = { ...labEffort(b, ids), lab: b } as Effort
      ids.add(effort.id)
      return effort
    })
  return {
    ...tracker,
    efforts: [...tracker.efforts.map((e) => ({ ...e, lab: taken.get(e.id) ?? null })), ...extra],
  }
}

/** Unfiltered, with our findings on top. For dates and counts, never for text that is shown. */
export async function getRecords(): Promise<Tracker> {
  const [live, overrides, lab] = await Promise.all([
    getUpstream(),
    loadData<Overrides>("overrides.json", localOverrides),
    getLab(),
  ])
  const tracker = live ?? (await loadData("tracker.json", localTracker as unknown as Tracker))
  return withLab(applyOverrides(tracker, overrides).tracker as Tracker, lab)
}
export const getTracker = async () => hideInTracker(await getRecords())
/** Upstream's own record of a project, with the fields of it the site otherwise leaves out. */
export type SourceRecord = Omit<Effort, "gta"> & {
  gta: Effort["gta"] & { stability?: number | string }
  highlights: string[]
  assessedAt?: string
}

/** Upstream's own record of one project, before our overrides, with the same text hidden as elsewhere. */
export async function getSourceRecord(id: string): Promise<SourceRecord | null> {
  const tracker =
    (await getUpstream()) ?? (await loadData("tracker.json", localTracker as unknown as Tracker))
  const effort = hideInTracker(tracker).efforts.find((e) => e.id === id) as
    | (SourceRecord & { highlights?: string[] })
    | undefined
  return effort
    ? { ...effort, highlights: (effort.highlights ?? []).filter((line) => !isHidden(line)) }
    : null
}
export const getMilestones = () => loadData("milestones.json", localMilestones as Milestone[])
export const getEvidence = async () =>
  (await loadData("evidence.json", localEvidence as unknown as { items: Evidence[] })).items
export const getChannels = () => loadData("channels.json", localChannels as Channel[])
export const getNews = async () =>
  hideInNews(await loadData("news.json", localNews as unknown as NewsFile))
/** Repos we or upstream ignored or flagged (copies, lures): never listed as "Found on GitHub". */
export function rejectedRepos(records: object): Set<string> {
  const r = records as {
    ignored?: { repo?: string }[]
    flagged?: { members?: (string | { repo?: string })[] }[]
  }
  const repos = [
    ...(r.ignored ?? []).map((i) => i.repo),
    ...(r.flagged ?? []).flatMap((f) =>
      (f.members ?? []).map((m) => (typeof m === "string" ? m : m.repo))
    ),
  ]
  return new Set(repos.filter((x): x is string => Boolean(x)).map((x) => x.toLowerCase()))
}

export const getActivity = async () => {
  const [activity, records] = await Promise.all([
    loadData("activity.json", localActivity as unknown as Activity),
    getRecords(),
  ])
  const rejected = rejectedRepos(records)
  return hideInActivity({
    ...activity,
    discovered: (activity.discovered ?? []).filter((r) => !rejected.has(r.repo.toLowerCase())),
  })
}

export { LADDER }

/** One line of the sum behind our score. A null note was never measured. */
export type ScorePart = {
  key: string
  label: string
  claimed: number
  counted: number
  max: number
  note: string | null
}

/** A milestone past Runnable. It counts only with a link for everything it needs. */
export type Goal = {
  key: string
  label: string
  desc: string
  met: boolean
  checks: {
    key: string
    label: string
    now: string
    claimed: boolean
    url: string | null
    met: boolean
  }[]
}

export type Standing = {
  id: string
  name: string
  url: string | null
  isPrivate: boolean
  nuked: string | null
  /** The repo is gone and nothing keeps the code public. */
  missing: boolean
  /** The repo is gone, but this fork or mirror keeps the code public. */
  mirror: string | null
  tier: Effort["tier"]
  /**
   * What the ranking goes by: the Lab's score once enough testers have reported, else ours. `tested`
   * says which.
   */
  rating: number
  /** Our score: the claim, discounted by how little of it others have seen. */
  ours: number
  /** The rating is the Lab's. */
  tested: boolean
  lab: LabResult | null
  /** Listed only because the Lab tests it. */
  labOnly: boolean
  parts: ScorePart[]
  /** What upstream scores it. Null when upstream doesn't list it. */
  sourceScore: number | null
  /** What it claims. */
  score: number
  stage: string
  /** One value per ROAD step: 0, 0.5 or 1. A goal is 0 or 1. */
  steps: number[]
  goals: Goal[]
  fps: number
  stars: number | null
  commits7d: number | null
  /** Points other people's evidence supports. Never more than the claimed score. */
  verified: number
  verifiedStage: string | null
  claimedStage: string
  checks: StageCheck[]
  /** Concrete observations from the newest footage, each with its source. */
  findings: { text: string; url?: string }[]
  findingsSource: string | null
  summary: string
  /** The graphics cards it has run on, main one first. Empty when nobody has said. */
  gpus: Gpu[]
}

const evidenceSum = (s: Standing) => s.checks.reduce((sum, c) => sum + c.confidence, 0)

/** Where the code can be read: its repo, or the mirror that keeps it public once the repo is gone. */
export function codeUrl(e: Pick<Effort, "repo" | "nuked" | "stats" | "mirror">) {
  if (!e.repo || e.nuked) return null
  if (!e.stats.missing) return repoUrl(e.repo)
  return e.mirror ? repoUrl(e.mirror) : null
}

/** By rating. Equal ratings go to the Lab-tested one, then by testers, evidence, the claim and stars. */
export function getStandings(tracker: Tracker, evidence: Evidence[]): Standing[] {
  return tracker.efforts
    .map((e): Standing => {
      const s = scoreEffort(e)
      const v = verify([...evidence.filter((x) => x.effortId === e.id), ...seenOutside(e)], s.score)
      const ours = rate(e, v.stages)
      const goals: Goal[] = goalsOf(e)
      const stage = stageOf(e)
      const lab = e.lab ?? null
      const tested = isTested(lab)
      return {
        id: e.id,
        name: e.name,
        url: codeUrl(e),
        isPrivate: isPrivateBuild(e),
        nuked: e.nuked?.at ?? null,
        // A repo that's gone isn't missing code when its forks keep it public.
        missing: (e.stats.missing ?? false) && !e.mirror,
        mirror: e.stats.missing && e.mirror ? e.mirror : null,
        tier: e.tier,
        rating: tested && lab ? Math.round(lab.lab.score * 10) / 10 : ours.score,
        ours: ours.score,
        tested,
        lab,
        labOnly: e.labOnly ?? false,
        parts: ours.parts,
        sourceScore: e.sourceScore ?? null,
        score: s.score,
        stage: stageLabel(stage),
        steps: [
          ...LADDER.map((m) => e.gta[m.key as keyof Effort["gta"]] ?? 0),
          ...goals.map((g) => Number(g.met)),
        ],
        goals,
        fps: (tested ? lab?.gta.fps : undefined) ?? e.gta.fps ?? 0,
        stars: e.stats.stars ?? null,
        commits7d: e.stats.commits7d ?? null,
        verified: v.score,
        verifiedStage: LADDER.find((m) => m.key === v.reached)?.label ?? null,
        claimedStage: stage,
        checks: v.stages,
        findings: e.findings ?? [],
        findingsSource: e.findingsSource ?? null,
        gpus: gpusOf(e.gpu),
        summary: e.summary,
      }
    })
    .sort(
      (a, b) =>
        Number(Boolean(a.nuked)) - Number(Boolean(b.nuked)) ||
        b.rating - a.rating ||
        Number(b.tested) - Number(a.tested) ||
        (b.lab?.testers ?? 0) - (a.lab?.testers ?? 0) ||
        evidenceSum(b) - evidenceSum(a) ||
        b.score - a.score ||
        (b.stars ?? 0) - (a.stars ?? 0)
    )
}

/** The sign on the home page: Yes, Yes unofficially, Maybe or Not yet. */
export type Verdict = "yes" | "unofficial" | "maybe" | "no"

export function getAnswer(tracker: Tracker) {
  const { leader } = overall(tracker.efforts)
  const live = tracker.efforts.filter((e) => !e.nuked)
  const stages = live.map(stageOf)
  const furthest = stages.sort((a, b) => stageRank(b) - stageRank(a))[0] ?? "groundwork"
  const done = furthest === "complete"
  /** A community build has reached our Playable goal: GTA VI runs on PC, though not from Rockstar. */
  const unofficial = stageRank(furthest) >= stageRank("smooth")
  /** A recording shows a community build at Playable speed on some PC, but none has the picture yet, or runs that well on most PCs. */
  const fast = live.some((e) =>
    goalsOf(e).some((g) => g.checks.some((c) => c.key === "fps" && c.met))
  )
  const verdict: Verdict = done ? "yes" : unofficial ? "unofficial" : fast ? "maybe" : "no"
  return {
    done,
    unofficial,
    verdict,
    furthest: stageLabel(furthest),
    leader: leader ? { name: leader.effort.name as string, score: leader.score as number } : null,
  }
}

/** What the opening clock counts from (released) or to. Null without a usable date. */
export function getDrop({ exe }: Pick<Tracker, "exe">) {
  const released = exe.status === "released" && Boolean(exe.releasedAt)
  const at = (released ? exe.releasedAt : exe.expectedAt) ?? exe.expected
  if (!at || !Number.isFinite(Date.parse(at))) return null
  const source = exe.source?.startsWith("https://") ? exe.source : null
  return { at, released, source }
}

export type Drop = NonNullable<ReturnType<typeof getDrop>>

const CHANGE_KINDS = new Set(["up", "down", "claim", "removed"])

/** Newest first. READMEs are quoted in some entries, so their emoji and list marks are dropped. */
export const getChanges = (tracker: Tracker, count: number) =>
  tracker.changes
    .filter((c) => CHANGE_KINDS.has(c.kind))
    .slice(-count)
    .reverse()
    .map((c) => ({
      ...c,
      text: plainTitle(c.text).replace(/“[-*]\s+/g, "“"),
    }))
