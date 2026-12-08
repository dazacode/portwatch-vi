/**
 * The mod catalogue page: categories, filters and the "works on" lines. Pure, so the server and the
 * browser filter the same way. The data is upstream's (lib/lab.ts reads it).
 */
import type { LabFile, Mod, ModsFile } from "@/lib/lab"

/** Upstream's shelves, in the order they are offered. A category we don't know keeps its own key. */
export const CATEGORIES: Record<string, string> = {
  launchers: "Launchers",
  menus: "Mod menus",
  multiplayer: "Multiplayer",
  hooks: "Script hooks",
  graphics: "Graphics",
  fixes: "Fixes",
  other: "Other",
}

const ORDER = Object.keys(CATEGORIES)

export const categoryLabel = (key: string) =>
  CATEGORIES[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/[-_]+/g, " ")

/** A mod's own category first, then the extra ones it is also listed under. */
export const categoriesOf = (m: Pick<Mod, "category" | "also">) => [
  ...new Set([m.category, ...(m.also ?? [])].filter(Boolean)),
]

/** Categories some mod is in, upstream's order first, with how many mods each holds. */
export function categoriesIn(mods: Pick<Mod, "category" | "also">[]) {
  const counts = new Map<string, number>()
  for (const m of mods) for (const c of categoriesOf(m)) counts.set(c, (counts.get(c) ?? 0) + 1)
  const rank = (k: string) => (ORDER.includes(k) ? ORDER.indexOf(k) : ORDER.length)
  return [...counts]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([key, count]) => ({ key, label: categoryLabel(key), count }))
}

export const SORTS = {
  trending: "Trending",
  liked: "Most liked",
  newest: "Newest",
  stars: "Stars",
} as const

export type Sort = keyof typeof SORTS
export type ModFilters = { q: string; category: string; sort: Sort }

export const NO_FILTERS: ModFilters = { q: "", category: "all", sort: "trending" }
export const MAX_QUERY = 60

/** What the filters read from a mod. Small, so it is cheap to send to the browser. */
export type ModEntry = {
  id: string
  name: string
  repo: string
  text: string
  categories: string[]
  trending: number
  likes: number
  stars: number
  listedAt: number
}

export const toEntry = (m: Mod): ModEntry => ({
  id: m.id,
  name: m.name,
  repo: m.repo,
  text: [m.gh.description, m.gh.lead].filter(Boolean).join(" "),
  categories: categoriesOf(m),
  trending: m.trending ?? 0,
  likes: m.likes ?? 0,
  stars: m.gh.stars ?? 0,
  listedAt: Date.parse(m.listedAt) || 0,
})

/** Anything the page doesn't know falls back to the default, so an old link still opens. */
export function parseFilters(params: Pick<URLSearchParams, "get">): ModFilters {
  const sort = params.get("sort")
  const category = params.get("category")?.trim().toLowerCase()
  return {
    q: (params.get("q") ?? "").slice(0, MAX_QUERY),
    category: category && /^[a-z0-9_-]{1,40}$/.test(category) ? category : "all",
    sort: sort && sort in SORTS ? (sort as Sort) : NO_FILTERS.sort,
  }
}

/** The query string without what is at its default. */
export function toQuery(f: ModFilters) {
  const params = new URLSearchParams()
  if (f.q.trim()) params.set("q", f.q)
  if (f.category !== NO_FILTERS.category) params.set("category", f.category)
  if (f.sort !== NO_FILTERS.sort) params.set("sort", f.sort)
  return params.toString()
}

const VALUE: Record<Sort, ((e: ModEntry) => number)[]> = {
  trending: [(e) => e.trending, (e) => e.likes],
  liked: [(e) => e.likes, (e) => e.trending],
  newest: [(e) => e.listedAt],
  stars: [(e) => e.stars],
}

/** Highest first. Ties go by name, so the order never depends on the file's. */
export function applyFilters<T extends ModEntry>(entries: T[], f: ModFilters): T[] {
  const q = f.q.trim().toLowerCase()
  const found = entries.filter(
    (e) =>
      (!q ||
        e.name.toLowerCase().includes(q) ||
        e.repo.toLowerCase().includes(q) ||
        e.text.toLowerCase().includes(q)) &&
      (f.category === "all" || e.categories.includes(f.category))
  )
  const keys = VALUE[f.sort]
  return found.sort((a, b) => {
    for (const key of keys) {
      const d = key(b) - key(a)
      if (d) return d
    }
    return a.name.localeCompare(b.name, "en", { sensitivity: "base" })
  })
}

/** Upstream writes a missing licence as null, or sometimes in words. */
export const licenceOf = (licence: string | null | undefined) =>
  licence?.trim() ? licence.trim() : "No licence"

/** The Lab's own name for each build, which can be newer than the one in the mod file. */
export const buildNames = (lab: Pick<LabFile, "builds"> | null | undefined) =>
  Object.fromEntries(Object.entries(lab?.builds ?? {}).map(([key, b]) => [key, b.name]))

export type Works = { build: string; name: string; yes: number; n: number }

/** Builds testers answered for, most answers first. */
export function worksOn(works: Mod["works"], names: Record<string, string>): Works[] {
  return (works ?? [])
    .filter((w) => w.n > 0)
    .map((w) => ({ ...w, name: names[w.build] || w.name || w.build }))
    .sort((a, b) => b.n - a.n || b.yes - a.yes || a.name.localeCompare(b.name))
}

/** "LarpCity 2 of 4": testers who said it worked there, of those who answered. */
export const worksText = (w: Pick<Works, "name" | "yes" | "n">) => `${w.name} ${w.yes} of ${w.n}`

/** The pick of the day, if it names a mod that is still listed. */
export const pickOf = (file: Pick<ModsFile, "pick" | "mods">) =>
  file.pick ? (file.mods.find((m) => m.id === file.pick?.id) ?? null) : null
