import { compact } from "@/lib/format"
import { LAB_URL, type LabMode, type LabResult, MIN_REPORTS } from "@/lib/lab"

const pct = (n: number) => `${Math.round(n * 100)}%`
const one = (n: number) => (Math.round(n * 10) / 10).toString()

// The Lab's names for what testers mark as drawn right, in its own order.
const FEATURES: Record<string, string> = {
  lighting: "Lighting",
  shadows: "Shadows",
  textures: "Textures",
  characters: "Characters",
  vegetation: "Vegetation",
  water: "Water",
  sky: "Sky",
  reflections: "Reflections",
  raytracing: "Ray tracing",
  vehicles: "Vehicles",
  hud: "HUD",
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-bold">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  )
}

function Split({
  title,
  rows,
}: {
  title: string
  rows: [string, { reports: number; fps: number | null }][]
}) {
  if (rows.length === 0) return null
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-1 grid gap-0.5 text-sm">
        {rows
          .toSorted((a, b) => b[1].reports - a[1].reports)
          .map(([name, v]) => (
            <li key={name} className="flex justify-between gap-4">
              <span>{name}</span>
              <span className="text-muted-foreground">
                {v.fps ? `${one(v.fps)} fps` : "no fps"}, {compact(v.reports)}{" "}
                {v.reports === 1 ? "report" : "reports"}
              </span>
            </li>
          ))}
      </ul>
    </div>
  )
}

function Mode({ name, mode }: { name: string; mode: LabMode }) {
  return (
    <li className="flex flex-wrap justify-between gap-x-4 text-sm">
      <span>Ray tracing {name}</span>
      <span className="text-muted-foreground">
        {one(mode.lab.score)}%, {mode.gta.fps ? `${one(mode.gta.fps)} fps, ` : ""}
        {compact(mode.reports)} reports
      </span>
    </li>
  )
}

/** What PortWatch Lab's testers found for one build, at the Lab's standard settings. */
export function LabResults({
  lab,
  updated,
  reference,
}: {
  lab: LabResult
  updated: string
  reference: string
}) {
  const fps = lab.gta.fps
  const features = Object.entries(FEATURES).flatMap(([key, label]) =>
    lab.features?.[key] == null ? [] : [{ key, label, value: lab.features[key] }]
  )
  const modes = (["off", "on"] as const).flatMap((m) =>
    lab.modes?.[m] ? [[m, lab.modes[m]] as const] : []
  )
  return (
    <section aria-labelledby="lab" className="pane mt-8 px-5 py-5">
      <h2 id="lab" className="text-lg font-semibold">
        PortWatch Lab
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Testers ran it on their own PCs and sent {lab.reports.toLocaleString("en")} reports at the
        Lab's standard: {reference}, no frame generation, ray tracing {lab.rt}. Across both ray
        tracing settings, {lab.testers.toLocaleString("en")} testers have tried it.
        {lab.reports < MIN_REPORTS &&
          ` Fewer than ${MIN_REPORTS} reports, so the ranking doesn't use this yet.`}
      </p>
      <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
        <Stat label="Lab score" value={`${one(lab.lab.score)}%`} />
        {fps ? (
          <Stat
            label="Frame rate"
            value={`${one(fps)} fps`}
            note={
              lab.fpsRange
                ? `Most between ${one(lab.fpsRange[0])} and ${one(lab.fpsRange[1])}`
                : undefined
            }
          />
        ) : (
          <Stat label="Frame rate" value="–" note="Too few reports with a frame rate" />
        )}
        {lab.worksShare != null && (
          <Stat label="Ran for" value={pct(lab.worksShare)} note="of testers" />
        )}
        {lab.crashesPerHour != null && (
          <Stat label="Crashes" value={one(lab.crashesPerHour)} note="per hour of play" />
        )}
        {lab.gta.vramGb ? (
          <Stat label="Video memory" value={`${one(lab.gta.vramGb)} GB`} note="in use" />
        ) : null}
        {lab.gta.ramGb ? (
          <Stat label="RAM" value={`${one(lab.gta.ramGb)} GB`} note="in use" />
        ) : null}
        <Stat label="With proof" value={compact(lab.withEvidence)} note="screenshots or logs" />
      </dl>
      {features.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold">Drawn right, by testers' marks</h3>
          <ul className="mt-2 grid gap-x-8 gap-y-1.5 sm:grid-cols-2">
            {features.map((f) => (
              <li key={f.key} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3 text-sm">
                <span>{f.label}</span>
                <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: pct(f.value) }}
                  />
                </span>
                <span className="text-right text-muted-foreground">{pct(f.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-6 grid gap-6 sm:grid-cols-3">
        <Split title="By graphics card" rows={Object.entries(lab.byVendor ?? {})} />
        <Split title="By system" rows={Object.entries(lab.byOs ?? {})} />
        {modes.length > 1 && (
          <div>
            <h3 className="text-sm font-semibold">By ray tracing</h3>
            <ul className="mt-1 grid gap-0.5">
              {modes.map(([m, mode]) => (
                <Mode key={m} name={m} mode={mode} />
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        From PortWatch Lab's results of {new Date(updated).toUTCString().slice(5, 22)} UTC. Tried
        it?{" "}
        <a
          href={LAB_URL}
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          Send your own report there
        </a>
        .
      </p>
    </section>
  )
}
