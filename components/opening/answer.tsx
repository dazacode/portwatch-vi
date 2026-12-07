import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import type { Verdict } from "@/lib/tracker"
import { cn } from "@/lib/utils"

const SIGN: Record<Verdict, string> = {
  yes: "Yes",
  unofficial: "Yes",
  maybe: "Possibility",
  no: "Not yet",
}

/** Under the sign when the answer isn't Rockstar's. Possibility: a fan build is fast enough on a 16 GB RAM PC. */
const NOTE: Partial<Record<Verdict, string>> = {
  unofficial: "Unofficially",
  maybe: "On all 16GB RAM PCs",
}

/** The question everyone comes with, answered by a sign that writes itself and catches. */
export function Answer({
  verdict,
  compact,
  still,
}: {
  verdict: Verdict
  /** Beside an open panel. */
  compact: boolean
  still: boolean
}) {
  const text = SIGN[verdict]
  const note = NOTE[verdict]
  /** A long word ("Possibility") at the short words' size runs off a phone. */
  const long = text.length > 7
  return (
    <div
      className={cn(
        "short:flex short:items-center short:justify-center short:gap-5",
        // Above a panel there is little height, beside one there is.
        compact && "max-lg:flex max-lg:items-center max-lg:justify-center max-lg:gap-3"
      )}
    >
      <h2
        className={cn(
          "leading-tight font-extrabold tracking-tight text-balance",
          compact
            ? "text-[clamp(1.1rem,min(5vw,4svh),2.25rem)] short:text-base"
            : "text-[clamp(1.35rem,min(6.2vw,6.5svh),3.75rem)]"
        )}
      >
        Is GTA 6 on PC?
      </h2>
      <p
        data-still={still || undefined}
        className={cn(
          "sign font-script",
          compact
            ? long
              ? "text-[clamp(1.75rem,min(7vw,7svh),3.5rem)] short:text-3xl"
              : "text-[clamp(2.75rem,min(13vw,11svh),6rem)] short:text-5xl"
            : long
              ? "text-[clamp(2.5rem,min(12vw,16svh),8.5rem)] short:text-[3rem]"
              : "text-[clamp(4rem,min(25vw,27svh),14rem)] short:text-[4.5rem]"
        )}
      >
        <span className="sign-tube">{text}</span>
        <span aria-hidden="true" className="sign-light">
          {text}
        </span>
      </p>
      {note && (
        <div
          className={cn(
            "flex flex-col items-center gap-3",
            // Clear of the tail of the y, which hangs below the sign.
            compact
              ? "mt-[clamp(0.25rem,3svh,1.5rem)] gap-2 max-lg:mt-0"
              : "mt-[clamp(0.5rem,6svh,3.5rem)] short:mt-0"
          )}
        >
          <p
            className={cn(
              "font-semibold tracking-[0.2em] text-white/85 uppercase",
              compact ? "text-xs" : "text-sm sm:text-base"
            )}
          >
            {note}
          </p>
          <Link
            href="/standings"
            className={cn(
              buttonVariants({ size: compact ? "sm" : "lg" }),
              "bg-white text-black hover:bg-white/85"
            )}
          >
            See the standings
          </Link>
        </div>
      )}
    </div>
  )
}
