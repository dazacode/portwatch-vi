import { Badge } from "@/components/ui/badge"
import { compact, utcDay } from "@/lib/format"
import type { Mod } from "@/lib/lab"
import { categoriesOf, categoryLabel, licenceOf, worksOn, worksText } from "@/lib/mods"

const link = "underline-offset-4 hover:underline focus-visible:underline"

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="font-medium break-words">{children}</dd>
    </div>
  )
}

/** One mod, as the catalogue lists it. Drawn on the server; the list only orders and hides cards. */
export function ModCard({ mod: m, names }: { mod: Mod; names: Record<string, string> }) {
  const gh = m.gh
  const text = gh.lead || gh.description
  const works = worksOn(m.works, names)
  const titleId = `mod-${m.id}-name`
  return (
    <article
      id={`mod-${m.id}`}
      aria-labelledby={titleId}
      className="pane flex h-full scroll-mt-24 flex-col p-5"
    >
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h3 id={titleId} translate="no" className="min-w-0 text-lg font-semibold break-words">
          {m.name}
        </h3>
        {gh.archived && <Badge variant="outline">Archived</Badge>}
        {m.stale && !gh.archived && <Badge variant="outline">Stale</Badge>}
      </div>
      <a
        href={`https://github.com/${m.repo}`}
        target="_blank"
        rel="noreferrer"
        translate="no"
        className={`mt-0.5 self-start font-mono text-xs break-all text-muted-foreground hover:text-foreground ${link}`}
      >
        {m.repo}
        <span className="sr-only"> on GitHub (opens in a new tab)</span>
      </a>
      {(gh.archived || m.stale) && (
        <p className="mt-2 text-xs text-muted-foreground">
          {gh.archived
            ? "Its owner archived the repository: it is read-only and gets no more updates."
            : "No recent commits. It may no longer be looked after."}
        </p>
      )}
      {text ? (
        <p className="mt-3 text-sm">{text}</p>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">No description.</p>
      )}
      <ul aria-label="Categories" className="mt-3 flex flex-wrap gap-1.5">
        {categoriesOf(m).map((c) => (
          <li key={c}>
            <Badge variant="secondary">{categoryLabel(c)}</Badge>
          </li>
        ))}
      </ul>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs min-[420px]:grid-cols-3">
        <Fact term="Stars">
          <span className="tabular-nums">{compact(gh.stars ?? 0)}</span>
        </Fact>
        <Fact term="Likes">
          <span className="tabular-nums">{m.likes ?? 0}</span>
        </Fact>
        <Fact term="Licence">{licenceOf(gh.licence)}</Fact>
        <Fact term="Language">{gh.language ?? "Not given"}</Fact>
        <Fact term="Latest release">
          {gh.release ? (
            <>
              <span translate="no">{gh.release.tag}</span>,{" "}
              <time dateTime={gh.release.at}>{utcDay(gh.release.at)}</time>
            </>
          ) : (
            "None yet"
          )}
        </Fact>
        <Fact term="Last push">
          {gh.pushedAt ? <time dateTime={gh.pushedAt}>{utcDay(gh.pushedAt)}</time> : "Unknown"}
        </Fact>
      </dl>
      <div className="mt-auto pt-4">
        <h4 className="text-xs text-muted-foreground">Works on</h4>
        {works.length > 0 ? (
          <ul className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
            {works.map((w) => (
              <li
                key={w.build}
                className="rounded-full border border-border px-2 py-0.5 tabular-nums"
              >
                {worksText(w)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-xs">No answers yet.</p>
        )}
      </div>
    </article>
  )
}
