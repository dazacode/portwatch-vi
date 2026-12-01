import { BUILDWATCH, type BuildWatchBuild } from "@/lib/buildwatch"
import { utcDay } from "@/lib/format"
import { REACHED, VICE, type VicePort } from "@/lib/viceboard"

const pct = (n: number | null) => (n === null ? "not given" : `${n}%`)

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-4">
    {children}
  </a>
)

/** What the other trackers found for this project. Shown beside ours, never scored. */
export function OtherTrackers({ build, port }: { build?: BuildWatchBuild; port?: VicePort }) {
  if (!build && !port) return null
  return (
    <section className="mt-10">
      <h2 className="mb-2 text-lg font-semibold">What other trackers found</h2>
      <p className="mb-3 max-w-prose text-sm text-muted-foreground">
        Trackers like us, read from their own public data. Their findings, credited to them; they
        don’t move our score.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {build && (
          <div className="pane p-5 text-sm">
            <p className="flex flex-wrap justify-between gap-x-4">
              <Out href={BUILDWATCH.site}>{BUILDWATCH.name}</Out>
              <span className="text-muted-foreground">
                {build.verified ? "Benchmarked on their PC" : "Their estimate, not benchmarked"}
                {build.updated && `, ${utcDay(build.updated)}`}
              </span>
            </p>
            <p className="mt-3">
              {build.metrics.fps === null ? "No frame rate" : `${build.metrics.fps} fps on average`}
              , stability {pct(build.metrics.stability)}, graphics {pct(build.metrics.graphics)},
              story {pct(build.metrics.story)}.
              {build.lowEnd !== null && ` On their low-end list at ${build.lowEnd}%.`}
            </p>
            {build.details && <p className="mt-2">{build.details}</p>}
            {build.pros.length + build.cons.length > 0 && (
              <ul className="mt-3 space-y-1">
                {build.pros.map((t) => (
                  <li key={t}>
                    <span className="text-muted-foreground">Good: </span>
                    {t}
                  </li>
                ))}
                {build.cons.map((t) => (
                  <li key={t}>
                    <span className="text-muted-foreground">Bad: </span>
                    {t}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {port && (
          <div className="pane p-5 text-sm">
            <p className="flex flex-wrap justify-between gap-x-4">
              <Out href={VICE.site}>Vice Board</Out>
              <span className="text-muted-foreground">From {VICE.name}’s users</span>
            </p>
            <p className="mt-3">
              {port.playing} {port.playing === 1 ? "person" : "people"} in it right now.{" "}
              {port.reviews === 0
                ? "No reviews yet."
                : `${port.reviews} ${port.reviews === 1 ? "review" : "reviews"}${
                    port.avgFps === null ? "" : `, ${port.avgFps} fps on average`
                  }${port.reached ? `, furthest reached: ${REACHED[port.reached]}` : ""}.`}
            </p>
            {port.issues.length > 0 && (
              <p className="mt-2">
                Problems reported: {port.issues.map((i) => `${i.label} (${i.count})`).join(", ")}.
              </p>
            )}
            {port.linux.length > 0 && (
              <p className="mt-2 text-muted-foreground">
                Runs on Linux: {port.linux.map((d) => `${d.name} (${d.count})`).join(", ")}.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
