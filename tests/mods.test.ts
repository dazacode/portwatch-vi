import { describe, expect, it } from "vitest"
import localLab from "@/data/community.json"
import localMods from "@/data/mods.json"
import type { LabFile, Mod, ModsFile } from "@/lib/lab"
import {
  applyFilters,
  buildNames,
  categoriesIn,
  categoriesOf,
  categoryLabel,
  licenceOf,
  NO_FILTERS,
  parseFilters,
  pickOf,
  toEntry,
  toQuery,
  worksOn,
  worksText,
} from "@/lib/mods"

const mod = (patch: Partial<Mod> & { id: string }, gh: Partial<Mod["gh"]> = {}): Mod => ({
  name: patch.id,
  repo: `someone/${patch.id}`,
  category: "other",
  also: [],
  listedAt: "2026-12-01T00:00:00Z",
  likes: 0,
  works: [],
  trending: 0,
  today: 0,
  stale: false,
  ...patch,
  gh: {
    description: "",
    lead: null,
    stars: 0,
    forks: 0,
    pushedAt: null,
    createdAt: null,
    licence: null,
    language: null,
    archived: false,
    release: null,
    ...gh,
  },
})

const MODS = [
  mod({ id: "alpha", category: "menus", also: ["multiplayer"], likes: 5, trending: 1 }),
  mod(
    { id: "bravo", category: "launchers", likes: 9, listedAt: "2026-12-05T00:00:00Z" },
    { stars: 3 }
  ),
  mod(
    { id: "charlie", category: "graphics", likes: 9, trending: 4 },
    { description: "HDR shader" }
  ),
  mod({ id: "delta", category: "menus", likes: 1 }, { stars: 40 }),
]
const entries = MODS.map(toEntry)
const ids = (list: { id: string }[]) => list.map((e) => e.id)

describe("categories", () => {
  it("puts the mod's own category first, then the extra ones", () => {
    expect(categoriesOf(MODS[0])).toEqual(["menus", "multiplayer"])
    expect(categoriesOf({ category: "menus", also: ["menus"] })).toEqual(["menus"])
  })

  it("lists only categories in use, in upstream's order, with counts", () => {
    expect(categoriesIn(MODS)).toEqual([
      { key: "launchers", label: "Launchers", count: 1 },
      { key: "menus", label: "Mod menus", count: 2 },
      { key: "multiplayer", label: "Multiplayer", count: 1 },
      { key: "graphics", label: "Graphics", count: 1 },
    ])
  })

  it("names a category it doesn't know from its key", () => {
    expect(categoryLabel("photo-mode")).toBe("Photo mode")
  })
})

describe("filters", () => {
  it("sorts by trending, then likes, by default", () => {
    expect(ids(applyFilters(entries, NO_FILTERS))).toEqual(["charlie", "alpha", "bravo", "delta"])
  })

  it("sorts by likes, newest and stars", () => {
    expect(ids(applyFilters(entries, { ...NO_FILTERS, sort: "liked" }))).toEqual([
      "charlie",
      "bravo",
      "alpha",
      "delta",
    ])
    expect(ids(applyFilters(entries, { ...NO_FILTERS, sort: "newest" }))[0]).toBe("bravo")
    expect(ids(applyFilters(entries, { ...NO_FILTERS, sort: "stars" }))[0]).toBe("delta")
  })

  it("finds by name, description or repo, and by any of a mod's categories", () => {
    expect(ids(applyFilters(entries, { ...NO_FILTERS, q: "HDR" }))).toEqual(["charlie"])
    expect(ids(applyFilters(entries, { ...NO_FILTERS, q: "someone/del" }))).toEqual(["delta"])
    expect(ids(applyFilters(entries, { ...NO_FILTERS, category: "multiplayer" }))).toEqual([
      "alpha",
    ])
    expect(ids(applyFilters(entries, { ...NO_FILTERS, category: "menus" }))).toEqual([
      "alpha",
      "delta",
    ])
  })

  it("round-trips through the address, leaving defaults out", () => {
    expect(toQuery(NO_FILTERS)).toBe("")
    const f = { q: "menu", category: "menus", sort: "stars" as const }
    expect(parseFilters(new URLSearchParams(toQuery(f)))).toEqual(f)
  })

  it("falls back to the defaults for what it doesn't know", () => {
    expect(parseFilters(new URLSearchParams("sort=best&category=<x>"))).toEqual(NO_FILTERS)
    expect(parseFilters(new URLSearchParams(`q=${"a".repeat(100)}`)).q).toHaveLength(60)
  })
})

describe("card text", () => {
  it("says when there is no licence", () => {
    expect(licenceOf(null)).toBe("No licence")
    expect(licenceOf("")).toBe("No licence")
    expect(licenceOf("MIT")).toBe("MIT")
  })

  it("names builds as the Lab does, most answers first, and drops empty ones", () => {
    const works = [
      { build: "cnf", name: "old name", yes: 2, n: 4 },
      { build: "x", name: "X", yes: 1, n: 6 },
      { build: "none", name: "None", yes: 0, n: 0 },
    ]
    const list = worksOn(works, { cnf: "LarpCity" })
    expect(list.map(worksText)).toEqual(["X 1 of 6", "LarpCity 2 of 4"])
  })

  it("finds the pick of the day only when it is still listed", () => {
    expect(pickOf({ pick: { id: "bravo", day: "2026-12-08" }, mods: MODS })?.id).toBe("bravo")
    expect(pickOf({ pick: { id: "gone", day: "2026-12-08" }, mods: MODS })).toBeNull()
    expect(pickOf({ pick: null, mods: MODS })).toBeNull()
  })
})

describe("upstream's copies", () => {
  const file = localMods as unknown as ModsFile
  const lab = localLab as unknown as LabFile

  it("gives every mod an entry and resolves build names from the Lab", () => {
    const names = buildNames(lab)
    expect(file.mods.map(toEntry)).toHaveLength(file.mods.length)
    for (const m of file.mods) {
      for (const w of worksOn(m.works, names)) expect(w.name).toBeTruthy()
    }
  })
})
