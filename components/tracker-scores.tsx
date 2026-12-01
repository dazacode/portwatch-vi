"use client"

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

export type TrackerScore = {
  /** The tracker's name, shown on hover. */
  name: string
  /** Its number for this project, or null when it doesn't list it. */
  value: string | null
  /** One line on what the number means, shown on hover. */
  note: string
}

/** Every outside tracker's number for a project in one place; hover or focus one to see whose it is. */
export function TrackerScores({ scores }: { scores: TrackerScore[] }) {
  const listed = scores.filter((s) => s.value !== null).length
  return (
    <TooltipProvider delay={100}>
      <div>
        <dt className="text-sm text-muted-foreground">Other trackers</dt>
        <dd className="flex items-baseline gap-x-2 text-4xl font-extrabold">
          {scores.map((s, i) => (
            <span key={s.name} className="flex items-baseline gap-x-2">
              {i > 0 && (
                <span aria-hidden="true" className="text-2xl font-normal text-muted-foreground">
                  ·
                </span>
              )}
              <Tooltip>
                <TooltipTrigger
                  aria-label={`${s.name}: ${s.value ?? "no number"}. ${s.note}`}
                  className={`cursor-help rounded-sm underline decoration-dotted decoration-2 underline-offset-8 focus-visible:outline-2 focus-visible:outline-offset-4 ${s.value === null ? "text-muted-foreground" : ""}`}
                >
                  {s.value ?? "–"}
                </TooltipTrigger>
                <TooltipContent>
                  <span>
                    <span className="font-semibold">{s.name}</span>
                    {s.value === null ? ":" : `: ${s.value}.`} {s.note}
                  </span>
                </TooltipContent>
              </Tooltip>
            </span>
          ))}
        </dd>
        <dd className="text-sm">
          {listed === 0 ? "Not listed on any" : `On ${listed} of ${scores.length}`}, hover for whose
        </dd>
      </div>
    </TooltipProvider>
  )
}
