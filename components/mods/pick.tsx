import { utcDay } from "@/lib/format"
import type { Mod } from "@/lib/lab"
import { categoryLabel, licenceOf } from "@/lib/mods"

const link = "underline underline-offset-4 hover:text-foreground"

/** The mod upstream puts forward today. */
export function Pick({ mod: m, day }: { mod: Mod; day: string }) {
  const text = m.gh.lead || m.gh.description
  return (
    <section aria-labelledby="pick" className="pane p-5 sm:p-6">
      <p className="text-xs text-muted-foreground">
        <span id="pick">Pick of the day</span>, <time dateTime={day}>{utcDay(day)}</time>
      </p>
      <h2 translate="no" className="mt-1 text-xl font-semibold break-words">
        {m.name}
      </h2>
      {text && <p className="mt-2 max-w-prose text-sm">{text}</p>}
      <p className="mt-3 text-xs text-muted-foreground">
        {categoryLabel(m.category)}, {licenceOf(m.gh.licence)}, {m.likes ?? 0}{" "}
        {m.likes === 1 ? "like" : "likes"}.{" "}
        <a href={`#mod-${m.id}`} className={link}>
          See its card
        </a>{" "}
        or{" "}
        <a href={`https://github.com/${m.repo}`} target="_blank" rel="noreferrer" className={link}>
          the code on GitHub
        </a>
        .
      </p>
    </section>
  )
}
