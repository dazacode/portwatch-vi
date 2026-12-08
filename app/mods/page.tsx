import { Suspense } from "react"
import { Container } from "@/components/container"
import { Catalogue, CatalogueFallback } from "@/components/mods/catalogue"
import { ModCard } from "@/components/mods/mod-card"
import { Pick } from "@/components/mods/pick"
import { utcDay, utcTime } from "@/lib/format"
import { getLab, getMods, MODS_URL } from "@/lib/lab"
import { buildNames, categoriesIn, pickOf, toEntry } from "@/lib/mods"
import { PAGES, pageMeta } from "@/lib/seo"

export const revalidate = 300
export const metadata = pageMeta(PAGES.mods)

const muted = "underline underline-offset-4 hover:text-foreground"

export default async function Page() {
  const [file, lab] = await Promise.all([getMods(), getLab()])
  const names = buildNames(lab)
  const pick = pickOf(file)
  const view = {
    entries: file.mods.map(toEntry),
    cards: Object.fromEntries(
      file.mods.map((m) => [m.id, <ModCard key={m.id} mod={m} names={names} />])
    ),
    categories: categoriesIn(file.mods),
  }

  return (
    <Container className="pt-8 pb-12">
      <h1 className="text-2xl font-semibold">Mods</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground sm:text-base">
        Open-source mods for the PC builds, catalogued by PortWatch, with who says each one works
        where.
      </p>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Likes and “did it work?” answers are given on{" "}
        <a href={MODS_URL} target="_blank" rel="noreferrer" className={muted}>
          PortWatch’s own mods page
        </a>
        . We only show them. Each mod is code on GitHub: read it before you run it.
      </p>

      {pick && file.pick && (
        <div className="mt-6 max-w-3xl">
          <Pick mod={pick} day={file.pick.day} />
        </div>
      )}

      <section aria-labelledby="catalogue" className="mt-10">
        <h2 id="catalogue" className="text-lg font-semibold">
          The catalogue
        </h2>
        <p className="mt-1 mb-5 max-w-2xl text-sm text-muted-foreground">
          “Works on” counts the testers who said a mod worked on a build, out of all who answered
          for it. One or two answers are not a verdict.
        </p>
        <Suspense fallback={<CatalogueFallback {...view} />}>
          <Catalogue {...view} />
        </Suspense>
      </section>

      <p className="mt-10 text-xs text-muted-foreground">
        Catalogue updated{" "}
        <time dateTime={file.updated}>
          {utcDay(file.updated)}, {utcTime(file.updated)}
        </time>
        , from PortWatch. Repository details come from GitHub.
      </p>
    </Container>
  )
}
