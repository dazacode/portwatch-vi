import { describe, expect, it } from "vitest"
import { parseBuildWatch, repoOf } from "@/lib/buildwatch"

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

  it("only takes GitHub repo links", () => {
    expect(repoOf("https://github.com/a/b/")).toBe("a/b")
    expect(repoOf("https://evil.example/a/b")).toBeNull()
    expect(repoOf("#")).toBeNull()
  })
})
