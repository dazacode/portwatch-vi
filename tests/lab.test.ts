import { describe, expect, it } from "vitest"
import {
  isLabFile,
  isTested,
  type LabBuild,
  type LabFile,
  MIN_REPORTS,
  matchLab,
  scoreBasis,
} from "@/lib/lab"
import { type Effort, getStandings, getTracker, type Tracker, withLab } from "@/lib/tracker"

const effort = (patch: Partial<Effort> = {}): Effort => ({
  id: "a",
  name: "Alpha",
  repo: "someone/alpha",
  tier: "tracked",
  summary: "",
  blockers: [],
  verification: "self-reported",
  gta: { loads: 1, boots: 1, menu: 1, world: 1, playable: 0, fps: 0 },
  stats: {},
  ...patch,
})

const build = (patch: Partial<LabBuild> & { score?: number } = {}): LabBuild => {
  const { score = 50, ...rest } = patch
  return {
    name: "Build",
    repo: null,
    effortId: null,
    status: "testing",
    rt: "off",
    gta: { loads: 1, boots: 1, menu: 1, world: 1, playable: 1, fps: 20 },
    lab: { score, reached: "playable", playable: true },
    testers: 40,
    reports: 30,
    withEvidence: 3,
    fpsRange: [18, 22],
    worksShare: 0.8,
    crashesPerHour: 0.5,
    ...rest,
  }
}

const file = (builds: Record<string, LabBuild>): LabFile => ({
  updated: "2026-12-08T22:00:00Z",
  reference: "a reference PC",
  totals: { testers: 1, reports: 1 },
  builds,
})

const tracker = (efforts: Effort[], extra: object = {}) =>
  ({
    updated: "2026-12-08",
    exe: { status: "unknown" },
    efforts,
    news: [],
    changes: [],
    headlines: [],
    dmca: [],
    flagged: [],
    scout: { lastRun: "2026-12-08T22:00:00Z" },
    ...extra,
  }) as Tracker

describe("matchLab", () => {
  it("prefers upstream's effortId, then the repo, then an alias, then the same id", () => {
    const efforts = [
      effort({ id: "one", repo: "x/one" }),
      effort({ id: "two", repo: "x/Two" }),
      effort({ id: "victory-nvidia", repo: "x/vn" }),
      effort({ id: "four", repo: null }),
    ]
    const { taken, rest } = matchLab(
      efforts,
      file({
        k1: build({ effortId: "one", repo: "y/elsewhere" }),
        k2: build({ repo: "X/two" }),
        darner: build({ repo: null }),
        four: build({ repo: "z/four" }),
        loose: build({ repo: "q/loose" }),
      })
    )
    expect(taken.get("one")?.key).toBe("k1")
    expect(taken.get("two")?.key).toBe("k2")
    expect(taken.get("victory-nvidia")?.key).toBe("darner")
    expect(taken.get("four")?.key).toBe("four")
    expect(rest.map((b) => b.key)).toEqual(["loose"])
  })

  it("gives each project one build, and won't match an id whose repo says otherwise", () => {
    const { taken, rest } = matchLab(
      [effort({ id: "cnf", repo: "hub/cnf" }), effort({ id: "city", repo: "larpcity/larp" })],
      file({ cnf: build({ repo: "larpcity/larp" }), again: build({ repo: "larpcity/larp" }) })
    )
    expect(taken.get("city")?.key).toBe("cnf")
    expect(taken.has("cnf")).toBe(false)
    expect(rest.map((b) => b.key)).toEqual(["again"])
  })

  it("matches a mirror like a repo", () => {
    const { taken } = matchLab(
      [effort({ id: "m", repo: "gone/m", mirror: "codeberg.org/a/m" })],
      file({ k: build({ repo: "codeberg.org/a/m" }) })
    )
    expect(taken.get("m")?.key).toBe("k")
  })
})

describe("withLab", () => {
  it("adds tested builds nobody lists, and leaves out thin or hand-ignored ones", () => {
    const t = withLab(
      tracker([effort({ id: "new" })], {
        ignored: [{ repo: "auto/skip", auto: true }, { repo: "hand/skip" }],
      }),
      file({
        new: build({ name: "Clash", repo: "other/new" }),
        thin: build({ repo: "a/thin", reports: MIN_REPORTS - 1 }),
        auto: build({ repo: "auto/skip" }),
        hand: build({ repo: "hand/skip" }),
        held: build({ repo: "a/held", status: "held" }),
        stuck: build({
          repo: "a/stuck",
          lab: { score: 3, reached: "groundwork", playable: false },
        }),
      })
    )
    const ids = t.efforts.map((e) => e.id)
    // "new" was taken by our id only if the repos agree: they don't, so the build gets an id of its own.
    expect(ids).toEqual(["new", "lab-new", "auto"])
    const added = t.efforts.find((e) => e.id === "auto")
    expect(added?.labOnly).toBe(true)
    expect(added?.lab?.key).toBe("auto")
    expect(t.efforts[0].lab).toBeNull()
  })

  it("keeps a Lab build without a repo as a private build", () => {
    const t = withLab(tracker([]), file({ secret: build({ repo: null }) }))
    expect(t.efforts[0].repo).toBeNull()
  })
})

describe("the ranking", () => {
  it("goes by the Lab's score once enough testers report, else ours", () => {
    const t = withLab(
      tracker([
        effort({ id: "tested", repo: "x/tested" }),
        effort({
          id: "untested",
          repo: "x/untested",
          gta: { loads: 1, boots: 1, menu: 1, world: 1, playable: 1, fps: 30 },
        }),
      ]),
      file({ k: build({ repo: "x/tested", score: 88.7 }) })
    )
    const [first, second] = getStandings(t, [])
    expect(first.id).toBe("tested")
    expect(first.rating).toBe(88.7)
    expect(first.tested).toBe(true)
    expect(first.ours).toBeLessThan(first.rating)
    expect(first.fps).toBe(20)
    expect(second.tested).toBe(false)
    expect(second.rating).toBe(second.ours)
    expect(scoreBasis(first)).toBe("Lab score, 40 testers")
    expect(scoreBasis(second, true)).toBe("our review")
  })

  it("doesn't count a Lab build with too few reports", () => {
    expect(isTested(build({ reports: MIN_REPORTS - 1 }))).toBe(false)
    expect(isTested(build({ reports: MIN_REPORTS }))).toBe(true)
    expect(isTested(null)).toBe(false)
  })
})

describe("the data in the repo", () => {
  it("is a Lab file the pages can read, and the standings use it", async () => {
    const { default: local } = await import("@/data/community.json")
    expect(isLabFile(local)).toBe(true)
    const standings = getStandings(await getTracker(), [])
    expect(standings.some((s) => s.tested)).toBe(true)
    expect(standings.some((s) => s.labOnly)).toBe(true)
  })
})
