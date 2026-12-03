import { ArrowUpRight, Check, Download, Info, Magnet, ShieldAlert } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { Container } from "@/components/container"
import { JsonLd } from "@/components/json-ld"
import { FEATURES, REPACK, STEPS } from "@/lib/repack"
import { PAGES, pageMeta, pageUrl } from "@/lib/seo"
import { SOURCE } from "@/lib/site"

export const revalidate = 86_400

const META = PAGES.download
const FITGIRL = "https://fitgirl-repacks.site/"

export const metadata = pageMeta({
  ...META,
  image: {
    url: "/repack/cover.jpg",
    width: 375,
    height: 500,
    alt: "Grand Theft Auto VI cover art",
  },
})

const day = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(REPACK.at))

const Out = ({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: React.ReactNode
}) => (
  <a href={href} target="_blank" rel="noreferrer" className={className}>
    {children}
  </a>
)

const link = "underline underline-offset-4 hover:text-primary"

const Primary = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Out
    href={href}
    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground shadow-[0_0_40px_-8px_var(--stripe-1)] transition-colors hover:bg-primary/85"
  >
    {children}
  </Out>
)

const Secondary = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Out
    href={href}
    className="inline-flex h-12 items-center justify-center gap-2 rounded-full border bg-(--pane) px-6 font-medium transition-colors hover:bg-muted"
  >
    {children}
  </Out>
)

const SPECS = [
  ["Version", `${REPACK.version}, ${REPACK.edition}`],
  ["Download", REPACK.sizes.download],
  ["Installed", REPACK.sizes.installed],
  ["Install time", REPACK.install],
  ["Free RAM to install", REPACK.ram],
  ["Languages", REPACK.languages],
  ["Company", REPACK.company],
]

export default function Page() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: `${REPACK.title} (FitGirl repack)`,
          description: META.description,
          url: pageUrl(META.path),
          softwareVersion: REPACK.version,
          applicationCategory: "GameApplication",
          operatingSystem: "Windows",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          sameAs: REPACK.page,
          publisher: { "@type": "Organization", name: "FitGirl", url: FITGIRL },
        }}
      />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_25%_0%,color-mix(in_oklch,var(--stripe-1)_26%,transparent),transparent)]"
        />
        <Container className="relative grid items-center gap-10 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pt-14">
          <div>
            <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
              FitGirl repack #{REPACK.number} · {day}
            </p>
            <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">
              GTA VI on a PC, already packaged
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-balance text-muted-foreground sm:text-xl">
              FitGirl's {REPACK.version} repack of the Xbox Series build, with the{" "}
              {REPACK.launcher.name} included. One install instead of a pile of recompiler tools,
              about {REPACK.sizes.download} to download.
            </p>
            <dl className="mt-6 flex flex-wrap gap-2 text-sm">
              {[
                [REPACK.version, "Xbox Series build"],
                [REPACK.sizes.download, "download"],
                [REPACK.sizes.installed, "installed"],
              ].map(([value, label]) => (
                <div key={label} className="rounded-full border bg-(--pane) px-3.5 py-1.5">
                  <dt className="sr-only">{label}</dt>
                  <dd>
                    <span className="font-semibold">{value}</span>{" "}
                    <span className="text-muted-foreground">{label}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 flex flex-wrap gap-3">
              <Primary href={REPACK.page}>
                <Download aria-hidden="true" className="size-5" />
                Get it from FitGirl
              </Primary>
              <Secondary href={REPACK.torrent.magnet}>
                <Magnet aria-hidden="true" className="size-5" />
                Open the torrent
              </Secondary>
            </div>
            <p className="mt-5 max-w-xl text-sm text-muted-foreground">
              FitGirl hosts the files and keeps the mirrors current. This page is a guide to hers,
              copied {day}. Still changeable: see{" "}
              <Link href="/can-i-run-it" className={link}>
                how your PC compares
              </Link>{" "}
              and{" "}
              <Out href={SOURCE.site} className={link}>
                the frame rates testers report
              </Out>
              .
            </p>
          </div>
          <figure className="mx-auto w-56 sm:w-64 lg:mx-0 lg:w-full">
            <Image
              src="/repack/cover.jpg"
              alt="Grand Theft Auto VI cover art, Jason and Lucia"
              width={375}
              height={500}
              fetchPriority="high"
              sizes="(min-width: 1024px) 22rem, 16rem"
              className="w-full rounded-2xl border shadow-2xl shadow-black/30"
            />
            <figcaption className="mt-3 text-center text-xs text-muted-foreground">
              Cover art. GTA VI is out on PS5 and Xbox Series X|S only; nothing here is an official
              PC version.
            </figcaption>
          </figure>
        </Container>
      </section>

      <Container className="max-w-4xl">
        <div className="pane flex gap-3 p-5 text-sm">
          <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-stripe-1" />
          <p>
            This is a packaged, installable copy of the <em>leaked</em> Xbox Series build, not
            Rockstar's PC release. It runs on Windows through a community recompiler, so expect a
            few frames per second and rough edges. The launcher's auto-update is off for security:
            check{" "}
            <Out href={REPACK.launcher.repo} className={link}>
              the Americas Launcher's GitHub
            </Out>{" "}
            yourself for newer versions.
          </p>
        </div>

        <section className="mt-12">
          <h2 className="text-2xl font-bold">What this is</h2>
          <p className="mt-3 text-muted-foreground">
            FitGirl took the Xbox Series S/X {REPACK.version} dump — {REPACK.sizes.dump} — and
            applied {REPACK.launcher.name} {REPACK.launcher.version} over it. The repack is lossless
            and MD5 perfect: nothing was ripped or re-encoded, and every file is identical to the
            original after installation. It installs to {REPACK.sizes.installed}, so you need that
            much free disk on top of the {REPACK.sizes.download} download.
          </p>
          <p className="mt-3 text-muted-foreground">
            Genres: {REPACK.genres.join(", ")}. Languages: {REPACK.languages}, changeable in the
            game settings.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold">Before you commit</h2>
          <dl className="mt-4 grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2">
            {SPECS.map(([term, value]) => (
              <div key={term} className="bg-(--pane) px-5 py-4">
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {term}
                </dt>
                <dd className="mt-1 font-medium wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted-foreground">
            Installation takes {REPACK.install} and needs {REPACK.ram} of free RAM, virtual memory
            included. A hard drive with {REPACK.sizes.installed} free is the bare minimum; an SSD
            makes both the install and the game far less painful.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold">How to play</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            FitGirl's own steps, in order. The <code>game</code> folder stays untouched, so another
            launcher can be used with it later.
          </p>
          <ol className="mt-5 space-y-4">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-4">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <p className="pt-0.5 text-sm">{step}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">
            Runners differ per graphics card: what works on NVIDIA often fails on AMD and the other
            way round. Try another from the list if one runs badly. The list grows constantly.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold">Download</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            All of it is on{" "}
            <Out href={REPACK.page} className={link}>
              FitGirl's page
            </Out>
            , with every link she published. The torrent is the quickest way over a well-seeded
            swarm.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="pane p-5">
              <h3 className="flex items-center gap-2 font-semibold">
                <Magnet aria-hidden="true" className="size-5 text-stripe-1" />
                Torrent
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                FitGirl's own torrent. A client and some patience are all you need.
              </p>
              <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                <li>
                  <Out href={REPACK.torrent.magnet} className="font-medium underline">
                    Magnet link
                  </Out>
                </li>
                <li aria-hidden="true" className="text-muted-foreground">
                  ·
                </li>
                {[{ name: "1337x", url: REPACK.torrent.page }].concat(REPACK.other).map((o) => (
                  <li key={o.url}>
                    <Out href={o.url} className={link}>
                      {o.name}
                    </Out>
                  </li>
                ))}
              </ul>
            </div>
            {REPACK.mirrors.map((m) => (
              <div key={m.name} className="pane p-5">
                <h3 className="font-semibold">{m.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{m.note}</p>
                <p className="mt-3 text-sm">
                  <Out href={REPACK.paste[m.paste as keyof typeof REPACK.paste]} className={link}>
                    All {m.parts.length} parts
                  </Out>
                </p>
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-muted-foreground">
                    Direct part links
                  </summary>
                  <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
                    {m.parts.map((url, i) => (
                      <li key={url}>
                        <Out href={url} className={link}>
                          part{String(i + 1).padStart(2, "0")}
                        </Out>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            ))}
          </div>
          <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
            <ShieldAlert aria-hidden="true" className="size-4 shrink-0" />
            FuckingFast is not up yet; FitGirl says "soon". Links copied from her page on {day} and
            unverified by us. If one dies, hers is the current list.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold">What the repack keeps</h2>
          <ul className="mt-4 space-y-2.5">
            {FEATURES.map((f) => (
              <li key={f} className="flex gap-3 text-sm">
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-stripe-2" />
                {f}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold">Screenshots</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {["shot-1", "shot-2", "shot-3"].map((name, i) => (
              <Image
                key={name}
                src={`/repack/${name}.jpg`}
                alt={`Grand Theft Auto VI screenshot ${i + 1}`}
                width={1600}
                height={900}
                sizes="(min-width: 640px) 20rem, 100vw"
                className="w-full rounded-xl border"
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Provided by FitGirl, from{" "}
            <Out
              href="https://en.riotpixels.com/games/grand-theft-auto-6/screenshots/"
              className={link}
            >
              Riot Pixels
            </Out>
            .
          </p>
        </section>

        <section className="mt-12 mb-16">
          <div className="pane flex flex-wrap items-center justify-between gap-4 p-5">
            <p className="max-w-xl text-sm">
              Packed by{" "}
              <Out href={FITGIRL} className="font-medium underline underline-offset-4">
                FitGirl
              </Out>
              . If the repack saves you time,{" "}
              <Out href="https://fitgirl-repacks.site/donations/" className="underline">
                she takes donations
              </Out>
              . Runners courtesy of{" "}
              <Out href={REPACK.launcher.repo} className="underline">
                Americas Launcher
              </Out>
              ; progress tracking by{" "}
              <Out href={SOURCE.site} className="underline">
                {SOURCE.name}
              </Out>
              .
            </p>
            <Primary href={REPACK.page}>
              <ArrowUpRight aria-hidden="true" className="size-5" />
              FitGirl's page
            </Primary>
          </div>
        </section>
      </Container>
    </>
  )
}
