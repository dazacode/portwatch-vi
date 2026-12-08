import { newestCommit } from "@/lib/atom"
import { isTracker } from "@/lib/overrides.mjs"
import { SOURCE } from "@/lib/site"
import type { Tracker } from "@/lib/tracker"

/** Seconds. How often it is asked whether there is something newer. */
const CHECK = 60

async function get(url: string, revalidate: number) {
  const res = await fetch(url, {
    headers: { "User-Agent": "viportlive" },
    next: { revalidate },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  return res
}

/**
 * One of upstream's data files as it was last published. Their commit feed says which commit is the newest,
 * and a file at a commit never changes, so there is no five-minute cache of a branch in between.
 * Null when it can't be read, or `check` refuses it: then the caller uses the synced copy.
 */
export async function getUpstreamFile<T>(
  file: string,
  check: (value: unknown) => boolean
): Promise<T | null> {
  // Tests and offline work use the copy in the repo.
  if (process.env.NODE_ENV === "test" || process.env.UPSTREAM_DATA === "off") return null
  try {
    const feed = await get(`https://github.com/${SOURCE.repo}/commits/main/${file}.atom`, CHECK)
    const sha = newestCommit(await feed.text())
    if (!sha) throw new Error("no commit in the feed")
    const raw = `https://raw.githubusercontent.com/${SOURCE.repo}/${sha}/${file}`
    const value: unknown = await (await get(raw, 86400)).json()
    if (!check(value)) throw new Error(`${file} at ${sha} is not shaped as the pages expect`)
    return value as T
  } catch (err) {
    console.error(
      `[upstream] ${file}: using the synced copy:`,
      err instanceof Error ? err.message : err
    )
    return null
  }
}

/** Upstream's tracker. Null when it can't be read, or isn't what the pages expect. */
export const getUpstream = () => getUpstreamFile<Tracker>("data/tracker.json", isTracker)
