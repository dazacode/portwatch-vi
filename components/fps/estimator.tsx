"use client"

import { ScanSearch, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
} from "@/components/ui/native-select"
import {
  type Estimate,
  estimateAll,
  type FpsBuild,
  formatFps,
  REFERENCE,
  type Rt,
  VERDICT_LABEL,
  type Verdict,
} from "@/lib/fps-estimate"
import { GPUS, type Gpu } from "@/lib/pc-check"
import { type Detection, matchRenderer, readRenderer } from "@/lib/pc-check-detect"
import { cn } from "@/lib/utils"

export type Choice = { gpu: string; rt: Rt }

/** The choice lives in the address, so a result can be shared and the form works without script. */
function toQuery(c: Choice) {
  const q = new URLSearchParams({ gpu: c.gpu })
  if (c.rt === "on") q.set("rt", "on")
  return q.toString()
}

function byBrand(list: Gpu[]) {
  const groups = new Map<string, Gpu[]>()
  for (const g of list) groups.set(g.brand, [...(groups.get(g.brand) ?? []), g])
  return [...groups]
}

const gpuOf = (id: string) => GPUS.find((g) => g.id === id) ?? REFERENCE

export function Estimator({
  builds,
  initial,
  chosen,
}: {
  builds: FpsBuild[]
  initial: Choice
  /** The address named a card, so the browser's guess isn't wanted. */
  chosen: boolean
}) {
  const [choice, setChoice] = useState<Choice>(initial)
  const [detected, setDetected] = useState<Detection | null>(null)
  const [ready, setReady] = useState(false)

  function save(next: Choice) {
    setChoice(next)
    window.history.replaceState(null, "", `?${toQuery(next)}`)
  }

  function detect(base: Choice) {
    const found = matchRenderer(readRenderer())
    setDetected(found)
    if (found.kind === "gpu") save({ ...base, gpu: found.gpu })
  }

  // Without a card in the address, start from the one the browser reports.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, with the address the page opened with
  useEffect(() => {
    setReady(true)
    if (!chosen) detect(initial)
  }, [])

  function set(patch: Partial<Choice>) {
    if ("gpu" in patch) setDetected(null)
    save({ ...choice, ...patch })
  }

  const gpu = gpuOf(choice.gpu)
  const results = estimateAll(builds, gpu, choice.rt)
  const max = Math.max(30, Math.ceil(Math.max(0, ...results.map((r) => r.range[1])) / 10) * 10)
  const playable = results.filter((r) => r.verdict === "playable").length

  return (
    <div className="space-y-8">
      <form action="/fps" method="get" className="pane p-5 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="grid gap-1.5">
            <label htmlFor="fps-gpu" className="text-sm font-medium">
              Graphics card
            </label>
            <NativeSelect
              id="fps-gpu"
              name="gpu"
              className="w-full"
              value={gpu.id}
              onChange={(e) => set({ gpu: e.target.value })}
            >
              {byBrand(GPUS).map(([brand, list]) => (
                <NativeSelectOptGroup key={brand} label={brand}>
                  {list.map((g) => (
                    <NativeSelectOption key={g.id} value={g.id}>
                      {g.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelectOptGroup>
              ))}
            </NativeSelect>
          </div>
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Ray tracing</legend>
            <div className="flex w-fit rounded-full border border-input">
              {(["off", "on"] as const).map((rt) => (
                <label
                  key={rt}
                  className="flex h-11 cursor-pointer items-center rounded-full px-5 text-sm text-muted-foreground transition-colors select-none has-checked:bg-foreground has-checked:text-background has-focus-visible:ring-3 has-focus-visible:ring-ring sm:h-9"
                >
                  <input
                    type="radio"
                    name="rt"
                    value={rt}
                    checked={choice.rt === rt}
                    onChange={() => set({ rt })}
                    className="sr-only"
                  />
                  {rt === "on" ? "On" : "Off"}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <noscript>
            <button type="submit" className="h-9 rounded-full border px-4 text-sm hover:bg-muted">
              Show estimates
            </button>
          </noscript>
          {ready && (
            <Button type="button" variant="outline" size="sm" onClick={() => detect(choice)}>
              <ScanSearch data-icon="inline-start" aria-hidden="true" />
              Detect my card
            </Button>
          )}
        </div>
        <div aria-live="polite">{detected && <DetectNote found={detected} gpu={gpu} />}</div>
      </form>

      <section aria-labelledby="fps-results">
        <h2 id="fps-results" className="text-lg font-semibold">
          Estimates for the {gpu.name}, ray tracing {choice.rt}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
          {results.length === 0
            ? "No build has enough Lab reports in this mode yet."
            : `${playable} of ${results.length} builds come out playable-ish (20 fps or more). Rough guesses, fastest first.`}
        </p>
        {(choice.rt === "on" && !gpu.rt) || gpu.estimate || gpu.id === REFERENCE.id ? (
          <ul className="mt-3 space-y-1.5 text-sm">
            {choice.rt === "on" && !gpu.rt && (
              <Note>
                Your card has no ray tracing hardware, so these ray tracing numbers don’t apply to
                it. Switch ray tracing off.
              </Note>
            )}
            {gpu.estimate && (
              <Note>
                This card has no benchmark in our sources; its speed is estimated from its closest
                relatives.
              </Note>
            )}
            {gpu.id === REFERENCE.id && (
              <Note>
                This is the Lab’s reference card, so nothing is scaled: these are the Lab’s own
                averages, from NVIDIA cards where enough reports came from them.
              </Note>
            )}
          </ul>
        ) : null}
        {results.length > 0 && (
          <ol className="pane mt-4 px-5 py-1">
            {results.map((r, i) => (
              <Row key={r.key} rank={i + 1} result={r} gpu={gpu} max={max} />
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-step-5" />
      <span>{children}</span>
    </li>
  )
}

function DetectNote({ found, gpu }: { found: Detection; gpu: Gpu }) {
  let text: string
  if (found.kind === "gpu") {
    text = `Your browser draws with an ${found.name}, so we chose the ${gpu.name}.`
    if (found.laptop) text += " That is a laptop chip, usually slower than the desktop card."
    if (found.others.length > 0) text += " If yours has another memory size, choose it above."
  } else if (found.kind === "mac") {
    text = `Your browser runs on an ${found.name}. There is no Mac version, so choose a PC card above to see how one would do.`
  } else if (found.kind === "hidden") {
    text = "Your browser didn’t say which graphics card it uses. Choose yours above."
  } else {
    text = `Your browser draws with ${found.name}, which isn’t on our list. Choose the closest card above.`
  }
  return (
    <div className="mt-4 flex gap-3 rounded-2xl bg-foreground/5 px-4 py-3 text-sm">
      <ScanSearch
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          found.kind === "gpu" ? "text-primary" : "text-muted-foreground"
        )}
      />
      <p>
        {text} <span className="text-muted-foreground">Read in your browser; nothing is sent.</span>
      </p>
    </div>
  )
}

const VERDICT_STYLE: Record<Verdict, string> = {
  playable: "bg-step-6 text-white dark:text-black",
  rough: "bg-step-5 text-white dark:text-black",
  no: "bg-foreground/10 text-muted-foreground",
}

const link = "underline-offset-4 hover:underline"

function Row({
  rank,
  result: r,
  gpu,
  max,
}: {
  rank: number
  result: Estimate
  gpu: Gpu
  max: number
}) {
  const at = (fps: number) => `${Math.min(fps / max, 1) * 100}%`
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2 border-b py-4 last:border-0">
      <span className="pt-0.5 text-sm text-muted-foreground tabular-nums">{rank}</span>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 className="font-medium wrap-anywhere">
            {r.href ? (
              <Link href={r.href} className={link}>
                {r.name}
              </Link>
            ) : (
              r.name
            )}
          </h3>
          <p className="text-sm">
            <span className="text-xl font-semibold tabular-nums">about {formatFps(r.fps)}</span> fps{" "}
            <span className="text-muted-foreground tabular-nums">
              ({formatFps(r.range[0])} to {formatFps(r.range[1])})
            </span>
          </p>
        </div>
        <div aria-hidden="true" className="relative mt-2 h-2 rounded-full bg-foreground/10">
          <div
            className="absolute inset-y-0 rounded-full bg-primary/30"
            style={{ left: at(r.range[0]), width: `calc(${at(r.range[1])} - ${at(r.range[0])})` }}
          />
          <div
            className="absolute -inset-y-0.5 w-1 -translate-x-1/2 rounded-full bg-primary"
            style={{ left: at(r.fps) }}
          />
          <span className="absolute -inset-y-1 w-px bg-foreground/50" style={{ left: at(20) }} />
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className={cn("rounded-full px-2 py-0.5 font-medium", VERDICT_STYLE[r.verdict])}>
            {VERDICT_LABEL[r.verdict]}
          </span>
          <span>
            {r.basis === "brand"
              ? `From ${r.reports.toLocaleString("en")} reports on ${gpu.brand} cards`
              : `From ${r.reports.toLocaleString("en")} reports on all cards`}
          </span>
          {r.vramShort && (
            <span className="flex items-center gap-1 text-foreground">
              <TriangleAlert aria-hidden="true" className="size-3.5 text-step-5" />
              May run out of video memory: it used {r.vramGb} GB in the Lab, your card has{" "}
              {gpu.vram} GB
            </span>
          )}
        </p>
      </div>
    </li>
  )
}
