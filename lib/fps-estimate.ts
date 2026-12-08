/**
 * "How would each build run on my PC?": a rough frame-rate estimate for each PortWatch Lab build on one
 * graphics card. It is worked out from the Lab's published averages, not measured on that card.
 *
 * The model, kept simple on purpose:
 *  1. Take the build's results for the chosen ray-tracing mode. A build without that mode, without an
 *     average frame rate, or with fewer than MIN_REPORTS reports in that mode is left out.
 *  2. The base is the mode's average fps, which the Lab gives for its reference PC (an RTX 4070 /
 *     Ryzen 7 7700X-class PC at 1440p upscaled to 4K). Where the reader's card brand has at least
 *     MIN_REPORTS reports of its own, that brand's average is the base instead: some builds run very
 *     differently on AMD and NVIDIA.
 *  3. Scale the base by the card's speed against the RTX 4070, both from the GPU table in pc-check.ts:
 *     fps × (card / RTX 4070) ^ EXPONENT. 0.85 is how strongly fps follows the graphics card in the
 *     Lab's own model of its reports (the starting value of its fit).
 *  4. The range is the Lab's range for the average, moved to the same base and scaled the same way;
 *     ±25% where the Lab gives none.
 *  5. A card with less video memory than the build used in the Lab is flagged: it may run out.
 *
 * The processor, memory and drivers are ignored, as are differences between cards beyond speed and
 * brand. Pure functions only: the page passes the numbers down and this runs in the browser.
 */
import type { LabFile, LabMode } from "@/lib/lab"
import { GPUS, type Gpu, type GpuBrand } from "@/lib/pc-check"

/** Fewer reports than this and a number isn't used. The same bar as the Lab's MIN_REPORTS. */
export const MIN_REPORTS = 5
/** How strongly fps follows the graphics card: the Lab model's starting value. */
export const EXPONENT = 0.85
/** The range used when the Lab gives none: this share either side of the estimate. */
export const SPREAD = 0.25
/** The Lab's reference card. Its numbers are for a PC like this one. */
export const REFERENCE_NAME = "GeForce RTX 4070"

export const REFERENCE: Gpu = (() => {
  const found = GPUS.find((g) => g.name === REFERENCE_NAME)
  if (!found) throw new Error(`${REFERENCE_NAME} is missing from the GPU table`)
  return found
})()

export type Rt = "on" | "off"
export const BRANDS: GpuBrand[] = ["NVIDIA", "AMD", "Intel"]

/** What the estimate needs from one build in one ray-tracing mode. */
export type FpsMode = {
  fps: number
  range: [number, number] | null
  vramGb: number | null
  reports: number
  testers: number
  /** Only brands with enough reports and a frame rate. */
  byBrand: Partial<Record<GpuBrand, { reports: number; fps: number }>>
}

export type FpsBuild = {
  key: string
  name: string
  /** Our project page, when the build is one of our projects. */
  href: string | null
  modes: Partial<Record<Rt, FpsMode>>
}

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n)

type ModeLike = Pick<LabMode, "reports" | "testers" | "fpsRange" | "byVendor"> & {
  gta?: LabMode["gta"]
}

function toMode(m: ModeLike | undefined): FpsMode | null {
  const fps = m?.gta?.fps
  if (!m || !isNumber(fps) || fps <= 0 || !(m.reports >= MIN_REPORTS)) return null
  const byBrand: FpsMode["byBrand"] = {}
  for (const brand of BRANDS) {
    const v = m.byVendor?.[brand]
    if (v && v.reports >= MIN_REPORTS && isNumber(v.fps) && v.fps > 0) {
      byBrand[brand] = { reports: v.reports, fps: v.fps }
    }
  }
  const range = m.fpsRange
  return {
    fps,
    range: range && isNumber(range[0]) && isNumber(range[1]) ? [range[0], range[1]] : null,
    vramGb: isNumber(m.gta?.vramGb) ? m.gta.vramGb : null,
    reports: m.reports,
    testers: m.testers ?? 0,
    byBrand,
  }
}

/**
 * The numbers the estimate needs, per build and mode, and nothing else. A build's main numbers are
 * for its own `rt` mode; `modes` holds either mode when the Lab splits them. `links` maps a Lab key
 * to our project id.
 */
export function toFpsBuilds(lab: LabFile, links: Record<string, string> = {}): FpsBuild[] {
  const out: FpsBuild[] = []
  for (const [key, b] of Object.entries(lab.builds)) {
    const modes: FpsBuild["modes"] = {}
    for (const rt of ["on", "off"] as const) {
      const mode = toMode(b.modes?.[rt] ?? (b.rt === rt ? b : undefined))
      if (mode) modes[rt] = mode
    }
    if (modes.on || modes.off) {
      out.push({ key, name: b.name, href: links[key] ? `/projects/${links[key]}` : null, modes })
    }
  }
  return out
}

export type Verdict = "playable" | "rough" | "no"

export const VERDICT_LABEL: Record<Verdict, string> = {
  playable: "Playable-ish",
  rough: "Rough",
  no: "Not really",
}

export const verdictOf = (fps: number): Verdict =>
  fps >= 20 ? "playable" : fps >= 10 ? "rough" : "no"

export type Estimate = {
  key: string
  name: string
  href: string | null
  fps: number
  range: [number, number]
  verdict: Verdict
  /** Whose average it starts from: the card's brand, or every card. */
  basis: "brand" | "overall"
  /** Reports behind the base. */
  reports: number
  vramShort: boolean
  vramGb: number | null
}

/** The card's speed against the reference, as a factor on frame rate. */
export const speedFactor = (gpu: Pick<Gpu, "perf">, reference: Pick<Gpu, "perf"> = REFERENCE) =>
  (gpu.perf / reference.perf) ** EXPONENT

export function estimate(
  build: Pick<FpsBuild, "key" | "name" | "href">,
  mode: FpsMode,
  gpu: Pick<Gpu, "brand" | "perf" | "vram">
): Estimate {
  const brand = mode.byBrand[gpu.brand]
  const base = brand ? brand.fps : mode.fps
  const scale = speedFactor(gpu)
  const fps = base * scale
  const [lo, hi] = mode.range
    ? [(mode.range[0] / mode.fps) * fps, (mode.range[1] / mode.fps) * fps]
    : [fps * (1 - SPREAD), fps * (1 + SPREAD)]
  return {
    key: build.key,
    name: build.name,
    href: build.href,
    fps,
    range: [Math.min(lo, fps), Math.max(hi, fps)],
    verdict: verdictOf(fps),
    basis: brand ? "brand" : "overall",
    reports: brand ? brand.reports : mode.reports,
    vramShort: mode.vramGb !== null && gpu.vram < mode.vramGb,
    vramGb: mode.vramGb,
  }
}

/** Every build with numbers for this mode, fastest first. */
export function estimateAll(
  builds: FpsBuild[],
  gpu: Pick<Gpu, "brand" | "perf" | "vram">,
  rt: Rt
): Estimate[] {
  return builds
    .flatMap((b) => {
      const mode = b.modes[rt]
      return mode ? [estimate(b, mode, gpu)] : []
    })
    .sort((a, b) => b.fps - a.fps || a.name.localeCompare(b.name))
}

/** Whole frames from 10 up; one decimal below, where a frame is a lot. */
export const formatFps = (fps: number) => (fps >= 9.95 ? String(Math.round(fps)) : fps.toFixed(1))
