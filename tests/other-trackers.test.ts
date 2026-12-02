import { describe, expect, it } from "vitest"
import { buildFor, parseBuildWatch, repoOf } from "@/lib/buildwatch"
import { portFor, type VicePort } from "@/lib/viceboard"

const FILE = `// Build data for BuildWatch VI.
window.BUILDWATCH_DATA = {
  "updated": "2026-12-01T06:05:00Z",
  "lowEndRanking": [{ "url": "https://github.com/Owner/Fast", "score": 60 }],
  "projects": [
    { "name": "Slow", "score": 40, "verified": false, "url": "#", "metrics": { "fps": "4", "story": "10%" } },
    { "name": "Fast", "author": "Owner", "score": 70, "verified": true, "vendor": "nvidia",
      "url": "https://github.com/Owner/Fast", "metrics": { "fps": "21", "stability": "64%" },
      "pros": ["Quick"], "cons": ["Dark"], "images": [{ "src": "x.jpg" }] }
  ]
};`

describe("BuildWatch data", () => {
  it("reads the file as JSON, highest score first", () => {
    const data = parseBuildWatch(FILE)
    expect(data?.updated).toBe("2026-12-01T06:05:00.000Z")
    expect(data?.builds.map((b) => b.name)).toEqual(["Fast", "Slow"])
    const [fast, slow] = data?.builds ?? []
    expect(fast).toMatchObject({ repo: "owner/fast", verified: true, vendor: "nvidia", lowEnd: 60 })
    expect(fast.metrics).toEqual({ fps: 21, story: null, stability: 64, graphics: null })
    expect(fast.pros).toEqual(["Quick"])
    expect(slow).toMatchObject({ repo: null, url: null, verified: false })
  })

  it("refuses what it can't read instead of guessing", () => {
    expect(parseBuildWatch("window.BUILDWATCH_DATA = nope")).toBeNull()
    expect(parseBuildWatch('window.BUILDWATCH_DATA = {"updated": null};')).toBeNull()
  })

  it("matches a renamed repo, and a build with no code by its name", () => {
    const data = parseBuildWatch(
      FILE.replace('"name": "Slow"', '"name": "Whiplash"').replaceAll(
        "https://github.com/Owner/Fast",
        "https://github.com/ProjectLeonida/mandy"
      )
    )
    const builds = data?.builds ?? []
    expect(
      buildFor(builds, {
        id: "leonida-continued",
        name: "Leonida Continued",
        repo: "ubiquitarianism/leonida",
      })?.name
    ).toBe("Fast")
    expect(buildFor(builds, { id: "whiplash-amd", name: "Whiplash (AMD)", repo: null })?.name).toBe(
      "Whiplash"
    )
    expect(
      buildFor(builds, {
        id: "leonida-continued",
        name: "Leonida Continued",
        repo: "ProjectLeonida/mandy",
      })?.name
    ).toBe("Fast")
    expect(buildFor(builds, { id: "kelvaroq", name: "Kelvaroq", repo: "a/b" })).toBeUndefined()
  })

  it("takes a project's GPU variants on the Vice Board together", () => {
    const port = (
      id: string,
      playing: number,
      reviews: number,
      verdict: number | null
    ): VicePort => ({
      id,
      name: `Whiplash (${id.split("-")[1]})`,
      gpu: null,
      playing,
      reviews,
      verdict,
      avgFps: null,
      reached: null,
      issues: [],
      lastReview: null,
      score: 55,
      linux: [],
    })
    const ports = [
      port("whiplash-amd", 1, 1, 4),
      port("whiplash-nvidia", 2, 3, 2),
      port("dexnom", 0, 0, null),
    ]
    expect(portFor(ports, "dexnom")?.id).toBe("dexnom")
    expect(portFor(ports, "whiplash")).toMatchObject({
      id: "whiplash",
      name: "Whiplash",
      playing: 3,
      reviews: 4,
      verdict: 2.5,
      score: null,
    })
    expect(portFor(ports, "kelvaroq")).toBeUndefined()
    const amd = [port("victory-amd", 1, 0, null)]
    expect(portFor(amd, "victory-amd")).toBeUndefined()
    expect(portFor(amd, "victory-amd-eikkapine")?.id).toBe("victory-amd")
  })

  it("only takes GitHub repo links", () => {
    expect(repoOf("https://github.com/a/b/")).toBe("a/b")
    expect(repoOf("https://evil.example/a/b")).toBeNull()
    expect(repoOf("#")).toBeNull()
  })
})
