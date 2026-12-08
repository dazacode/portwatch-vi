import { describe, expect, it } from "vitest"
import community from "@/data/community.json"
import {
  EXPONENT,
  estimate,
  estimateAll,
  type FpsBuild,
  type FpsMode,
  formatFps,
  MIN_REPORTS,
  REFERENCE,
  speedFactor,
  toFpsBuilds,
  verdictOf,
} from "@/lib/fps-estimate"
import { MIN_REPORTS as LAB_MIN_REPORTS, type LabBuild, type LabFile } from "@/lib/lab"
import { GPUS } from "@/lib/pc-check"

const gpu = (id: string) => {
  const found = GPUS.find((g) => g.id === id)
  if (!found) throw new Error(`no GPU ${id}`)
  return found
}

const mode = (patch: Partial<FpsMode> = {}): FpsMode => ({
  fps: 20,
  range: [18, 22],
  vramGb: 12,
  reports: 100,
  testers: 80,
  byBrand: {},
  ...patch,
})

const build = (patch: Partial<FpsBuild> = {}): FpsBuild => ({
  key: "b",
  name: "B",
  href: null,
  modes: { off: mode() },
  ...patch,
})

const labBuild = (patch: Partial<LabBuild> = {}): LabBuild =>
  ({
    name: "X",
    repo: null,
    effortId: null,
    status: "testing",
    rt: "off",
    gta: { fps: 15, vramGb: 10 },
    lab: { score: 50, reached: "playable", playable: true },
    testers: 10,
    reports: 10,
    withEvidence: 0,
    fpsRange: [14, 16],
    worksShare: 0.8,
    crashesPerHour: 1,
    byVendor: {},
    ...patch,
  }) as LabBuild

const labOf = (builds: Record<string, LabBuild>): LabFile => ({
  updated: "2026-12-08T00:00:00Z",
  reference: "ref",
  totals: { testers: 1, reports: 1 },
  builds,
})

describe("the reference", () => {
  it("is the RTX 4070 from the GPU table", () => {
    expect(REFERENCE.name).toBe("GeForce RTX 4070")
    expect(speedFactor(REFERENCE)).toBe(1)
  })

  it("uses the Lab's report bar", () => {
    expect(MIN_REPORTS).toBe(LAB_MIN_REPORTS)
  })
})

describe("estimate", () => {
  it("gives the Lab's average on the reference card", () => {
    const e = estimate(build(), mode(), { ...REFERENCE, brand: "Intel" })
    expect(e.fps).toBeCloseTo(20)
    expect(e.range[0]).toBeCloseTo(18)
    expect(e.range[1]).toBeCloseTo(22)
    expect(e.basis).toBe("overall")
    expect(e.reports).toBe(100)
  })

  it("scales by speed to the power 0.85", () => {
    const fast = { brand: "Intel" as const, perf: REFERENCE.perf * 2, vram: 16 }
    const e = estimate(build(), mode(), fast)
    expect(e.fps).toBeCloseTo(20 * 2 ** EXPONENT)
    expect(e.range[0]).toBeCloseTo(18 * 2 ** EXPONENT)
  })

  it("starts from the brand's average when it has enough reports", () => {
    const m = mode({ byBrand: { AMD: { reports: 40, fps: 10 } } })
    const amd = estimate(build(), m, { brand: "AMD", perf: REFERENCE.perf, vram: 16 })
    expect(amd.fps).toBeCloseTo(10)
    expect(amd.basis).toBe("brand")
    expect(amd.reports).toBe(40)
    // The Lab's range moves with the base: 18-22 around 20 becomes 9-11 around 10.
    expect(amd.range[0]).toBeCloseTo(9)
    expect(amd.range[1]).toBeCloseTo(11)
    const nvidia = estimate(build(), m, { brand: "NVIDIA", perf: REFERENCE.perf, vram: 16 })
    expect(nvidia.basis).toBe("overall")
    expect(nvidia.fps).toBeCloseTo(20)
  })

  it("uses ±25% without a Lab range", () => {
    const e = estimate(build(), mode({ range: null }), REFERENCE)
    expect(e.range[0]).toBeCloseTo(15)
    expect(e.range[1]).toBeCloseTo(25)
  })

  it("keeps the estimate inside its range", () => {
    const e = estimate(build(), mode({ range: [21, 25] }), REFERENCE)
    expect(e.range[0]).toBeLessThanOrEqual(e.fps)
    expect(e.range[1]).toBeGreaterThanOrEqual(e.fps)
  })

  it("flags a card with less video memory than the build used", () => {
    expect(estimate(build(), mode({ vramGb: 13.2 }), gpu("rtx-4070")).vramShort).toBe(true)
    expect(estimate(build(), mode({ vramGb: 12 }), gpu("rtx-4070")).vramShort).toBe(false)
    expect(estimate(build(), mode({ vramGb: null }), gpu("rtx-3070")).vramShort).toBe(false)
  })
})

describe("verdict", () => {
  it("splits at 10 and 20 fps", () => {
    expect(verdictOf(20)).toBe("playable")
    expect(verdictOf(19.9)).toBe("rough")
    expect(verdictOf(10)).toBe("rough")
    expect(verdictOf(9.9)).toBe("no")
  })
})

describe("formatFps", () => {
  it("shows a decimal only under 10", () => {
    expect(formatFps(18.4)).toBe("18")
    expect(formatFps(7.26)).toBe("7.3")
    expect(formatFps(9.97)).toBe("10")
  })
})

describe("toFpsBuilds", () => {
  it("reads the main numbers as the build's own mode", () => {
    const [b] = toFpsBuilds(labOf({ x: labBuild({ rt: "on" }) }))
    expect(b.modes.on?.fps).toBe(15)
    expect(b.modes.off).toBeUndefined()
  })

  it("prefers the split modes", () => {
    const main = labBuild()
    const [b] = toFpsBuilds(
      labOf({
        x: {
          ...main,
          modes: {
            off: { ...main, score: 1, gta: { fps: 12 } },
            on: { ...main, score: 1, gta: { fps: 8 }, fpsRange: null },
          },
        },
      })
    )
    expect(b.modes.off?.fps).toBe(12)
    expect(b.modes.on?.fps).toBe(8)
    expect(b.modes.on?.range).toBeNull()
  })

  it("leaves out modes without fps or with too few reports", () => {
    const builds = toFpsBuilds(
      labOf({
        nofps: labBuild({ gta: {} }),
        few: labBuild({ reports: MIN_REPORTS - 1 }),
        ok: labBuild({ reports: MIN_REPORTS }),
        broken: { name: "No numbers", reports: 9 } as unknown as LabBuild,
      })
    )
    expect(builds.map((b) => b.key)).toEqual(["ok"])
  })

  it("keeps only brands with enough reports and a frame rate", () => {
    const [b] = toFpsBuilds(
      labOf({
        x: labBuild({
          byVendor: {
            NVIDIA: { reports: 50, fps: 14 },
            AMD: { reports: 3, fps: 20 },
            Intel: { reports: 9, fps: null },
          },
        }),
      })
    )
    expect(b.modes.off?.byBrand).toEqual({ NVIDIA: { reports: 50, fps: 14 } })
  })

  it("links a build only when it is one of our projects", () => {
    const builds = toFpsBuilds(labOf({ a: labBuild(), b: labBuild() }), { a: "victory" })
    expect(builds.find((b) => b.key === "a")?.href).toBe("/projects/victory")
    expect(builds.find((b) => b.key === "b")?.href).toBeNull()
  })
})

describe("estimateAll", () => {
  it("ranks the builds with numbers for the mode, fastest first", () => {
    const list = estimateAll(
      [
        build({ key: "slow", name: "Slow", modes: { off: mode({ fps: 5 }) } }),
        build({ key: "fast", name: "Fast", modes: { off: mode({ fps: 25 }) } }),
        build({ key: "rt", name: "RT only", modes: { on: mode() } }),
      ],
      REFERENCE,
      "off"
    )
    expect(list.map((e) => e.key)).toEqual(["fast", "slow"])
  })

  it("works on the Lab's real file", () => {
    const builds = toFpsBuilds(community as unknown as LabFile)
    expect(builds.length).toBeGreaterThan(0)
    for (const rt of ["on", "off"] as const) {
      for (const e of estimateAll(builds, gpu("rx-7800-xt"), rt)) {
        expect(Number.isFinite(e.fps)).toBe(true)
        expect(e.fps).toBeGreaterThan(0)
        expect(e.reports).toBeGreaterThanOrEqual(MIN_REPORTS)
      }
    }
  })
})
