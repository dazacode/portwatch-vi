"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  applyFilters,
  MAX_QUERY,
  type ModEntry,
  type ModFilters,
  NO_FILTERS,
  parseFilters,
  SORTS,
  type Sort,
  toQuery,
} from "@/lib/mods"

type Props = {
  entries: ModEntry[]
  /** One card for each mod, drawn on the server. */
  cards: Record<string, React.ReactNode>
  categories: { key: string; label: string; count: number }[]
}

const URL_DELAY = 250

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  )
}

/** Filters live in the address, so a view can be shared. Typing reaches it after a short pause. */
export function Catalogue(props: Props) {
  const read = parseFilters(useSearchParams())
  // A category no mod is in any more shows everything.
  const filters = props.categories.some((c) => c.key === read.category)
    ? read
    : { ...read, category: NO_FILTERS.category }
  const [q, setQ] = useState(filters.q)
  const written = useRef(filters.q)

  useEffect(() => {
    if (filters.q === written.current) return
    written.current = filters.q
    setQ(filters.q)
  }, [filters.q])

  function save(next: ModFilters) {
    const query = toQuery(next)
    written.current = parseFilters(new URLSearchParams(query)).q
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname)
  }

  const pending = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(pending.current), [])

  return (
    <CatalogueView
      {...props}
      filters={{ ...filters, q }}
      onChange={(next) => {
        clearTimeout(pending.current)
        setQ(next.q)
        if (next.q === q || !next.q) save(next)
        else pending.current = setTimeout(() => save(next), URL_DELAY)
      }}
    />
  )
}

/** What the server sends before the address is known: every mod, in the default order. */
export const CatalogueFallback = (props: Props) => (
  <CatalogueView {...props} filters={NO_FILTERS} disabled />
)

function CatalogueView({
  entries,
  cards,
  categories,
  filters,
  onChange,
  disabled = false,
}: Props & { filters: ModFilters; onChange?: (next: ModFilters) => void; disabled?: boolean }) {
  const set = (patch: Partial<ModFilters>) => onChange?.({ ...filters, ...patch })
  const search = useRef<HTMLInputElement>(null)
  // The button goes away with the filters, so focus moves to the search.
  const clear = () => {
    onChange?.(NO_FILTERS)
    search.current?.focus()
  }
  const found = applyFilters([...entries], filters)
  const filtered = Boolean(filters.q.trim()) || filters.category !== NO_FILTERS.category

  return (
    <>
      <search
        aria-label="Find mods"
        className="grid items-end gap-3 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap"
      >
        <Field id="mods-q" label="Search">
          <input
            ref={search}
            id="mods-q"
            type="search"
            placeholder="Name, description or repository"
            value={filters.q}
            maxLength={MAX_QUERY}
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            onChange={(e) => set({ q: e.target.value })}
            className="h-11 w-full min-w-0 rounded-full border border-input bg-(--pane) px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50 sm:h-9 sm:w-72 pointer-fine:text-sm dark:bg-input/30"
          />
        </Field>
        <Field id="mods-category" label="Category">
          <NativeSelect
            id="mods-category"
            className="w-full sm:w-fit"
            value={filters.category}
            disabled={disabled}
            onChange={(e) => set({ category: e.target.value })}
          >
            <NativeSelectOption value="all">Every category</NativeSelectOption>
            {categories.map((c) => (
              <NativeSelectOption key={c.key} value={c.key}>
                {c.label} ({c.count})
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field id="mods-sort" label="Sort by">
          <NativeSelect
            id="mods-sort"
            className="w-full sm:w-fit"
            value={filters.sort}
            disabled={disabled}
            onChange={(e) => set({ sort: e.target.value as Sort })}
          >
            {Object.entries(SORTS).map(([key, label]) => (
              <NativeSelectOption key={key} value={key}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      </search>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p role="status" className="text-sm text-muted-foreground">
          {filtered ? `${found.length} of ${entries.length} mods` : `${entries.length} mods`}
        </p>
        {filtered && (
          <Button variant="outline" size="sm" onClick={clear}>
            Clear
          </Button>
        )}
      </div>

      {found.length > 0 ? (
        <ul aria-label="Mods" className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {found.map((e) => (
            <li key={e.id}>{cards[e.id]}</li>
          ))}
        </ul>
      ) : (
        <Empty className="pane mt-4">
          <EmptyHeader>
            <EmptyTitle>No mod matches</EmptyTitle>
            <EmptyDescription>Try another word, or another category.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" size="sm" onClick={clear}>
              Show all {entries.length} mods
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </>
  )
}
