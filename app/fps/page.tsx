import Link from "next/link"
import { Container } from "@/components/container"
import { Estimator } from "@/components/fps/estimator"
import { utcDay } from "@/lib/format"
import { EXPONENT, MIN_REPORTS, REFERENCE, type Rt, SPREAD, toFpsBuilds } from "@/lib/fps-estimate"
import { getLab, LAB_URL } from "@/lib/lab"
import { GPUS } from "@/lib/pc-check"
import { PAGES, pageMeta } from "@/lib/seo"
import { getTracker } from "@/lib/tracker"

export const revalidate = 300
export const metadata = pageMeta(PAGES.fps)

type Props = { searchParams: Promise<{ gpu?: string | string[]; rt?: string | string[] }> }

const muted = "underline underline-offset-4 hover:text-foreground"
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default async function Page({ searchParams }: Props) {
  const [params, lab, tracker] = await Promise.all([searchParams, getLab(), getTracker()])
  // Our project page for each Lab build we list.
  const links: Record<string, string> = {}
  for (const e of tracker.efforts) if (e.lab?.key) links[e.lab.key] = e.id
  const builds = toFpsBuilds(lab, links)

  const asked = one(params.gpu)
  const known = GPUS.some((g) => g.id === asked)
  const rt: Rt = one(params.rt) === "on" ? "on" : "off"
  const pct = Math.round(SPREAD * 100)

  return (
    <Container className="pt-8 pb-12">
      <div className="max-w-3xl space-y-10">
        <section>
          <h1 className="text-2xl font-semibold">How would each build run on my PC?</h1>
          <p className="mt-2 text-muted-foreground">
            Choose your graphics card and whether ray tracing is on. For each fan build tested in
            PortWatch Lab, this works out a rough frame rate on your card from the Lab’s averages.
            It is an estimate, not a measurement: nobody has run these builds on your PC.
          </p>
        </section>

        <Estimator
          builds={builds}
          initial={{ gpu: known ? (asked as string) : REFERENCE.id, rt }}
          chosen={known}
        />

        <section>
          <h2 className="text-lg font-semibold">How this is worked out</h2>
          <div className="mt-2 space-y-3 text-muted-foreground">
            <p>
              PortWatch Lab’s testers run the builds on their own PCs and send what they got. The
              Lab publishes an average frame rate for each build, at one standard: {lab.reference},
              no frame generation. Ray tracing on and off are kept apart.
            </p>
            <p>
              We start from that average. When at least {MIN_REPORTS} reports came from cards of
              your brand, we start from their average instead, because some builds run very
              differently on AMD and NVIDIA. Then we scale it by how fast your card is against the{" "}
              {REFERENCE.name}, from the same benchmarks as{" "}
              <Link href="/can-i-run-it" className={muted}>
                Can my PC run GTA VI?
              </Link>
              , raised to the power {EXPONENT}. That is how strongly frame rate follows the graphics
              card in the Lab’s own model of its reports. A card twice as fast comes out about{" "}
              {(2 ** EXPONENT).toFixed(1)} times the frame rate.
            </p>
            <p>
              The range is the Lab’s range for the average, scaled the same way, or {pct}% either
              side where the Lab gives none. It says how sure the average is, not how much one PC
              can differ, so your own result can fall outside it. Builds with fewer than{" "}
              {MIN_REPORTS} reports in a mode, or no average frame rate, are left out. A build is
              flagged when it used more video memory in the Lab than your card has.
            </p>
            <p>
              Your processor, memory, drivers and settings aren’t counted, and these builds change
              from day to day. Playable-ish means 20 fps or more, rough 10 to 20, and not really
              under 10.
            </p>
            <p>
              Lab figures updated on <time dateTime={lab.updated}>{utcDay(lab.updated)}</time>, from{" "}
              {lab.totals.reports.toLocaleString("en")} reports by{" "}
              {lab.totals.testers.toLocaleString("en")} testers.
            </p>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold">Add your own results</h2>
          <p className="mt-2 text-muted-foreground">
            If you have tried a build, send what you got to{" "}
            <a href={LAB_URL} target="_blank" rel="noreferrer" className={muted}>
              PortWatch Lab
            </a>
            , on upstream’s own site. Every report makes these averages, and this estimate, a little
            better. We only show the Lab’s totals; reports aren’t sent here.
          </p>
        </section>
      </div>
    </Container>
  )
}
