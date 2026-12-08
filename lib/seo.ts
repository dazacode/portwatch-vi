import type { Metadata } from "next"
import { utcDay } from "@/lib/format"
import type { IntelItem } from "@/lib/intel"
import { SITE } from "@/lib/site"
import type { Project } from "@/lib/standings"
import type { NewsArticle, Standing } from "@/lib/tracker"

export const FEED = "/feed.xml"

export const pageUrl = (path: string) => SITE.url + (path === "/" ? "" : path)

/** Cut at a word, for descriptions. */
export function clip(text: string, max: number) {
  const plain = text.replace(/\s+/g, " ").trim()
  if (plain.length <= max) return plain
  return `${plain.slice(0, max).replace(/[\s,.;:]+\S*$/, "")}…`
}

/** Everything a page says about itself. The address is the plain path, whatever is filtered or open. */
export function pageMeta({
  title,
  description,
  path,
  published,
  image = OG_IMAGE,
}: {
  title: string
  description: string
  path: string
  /** Makes it an article. */
  published?: string
  /** The link preview. The site's own card unless a page has a better one. */
  image?: { url: string; width: number; height: number; alt: string }
}): Metadata {
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: {
      canonical: path,
      types: { "application/rss+xml": [{ url: FEED, title: `${SITE.name}: articles and board` }] },
    },
    openGraph: {
      ...(published ? { type: "article", publishedTime: published } : { type: "website" }),
      siteName: SITE.name,
      url: path,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  }
}

const OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${SITE.name}: ${SITE.description}`,
}

export const HOME = {
  title: `${SITE.name}: does GTA VI run on PC yet?`,
  description:
    "An unofficial tracker of the community projects trying to run GTA VI on PC: live streams, standings, commits and news, plus FitGirl's repack and its mirrors.",
}

export const standingsMeta = (projects: number) => ({
  title: "Standings of every GTA VI PC port",
  description: `${projects} community projects trying to run GTA VI on PC, scored by what they claim and how much of it independent people have seen.`,
  path: "/standings",
})

export const PAGES = {
  news: {
    title: "News about running GTA VI on PC",
    description:
      "Everything around the community projects trying to run GTA VI on PC on one timeline: sourced reports, press stories, commits and pull requests, takedowns and projects joining the board.",
    path: "/news",
  },
  verify: {
    title: "Prove a GTA VI PC run live",
    description:
      "How a project shows that its GTA VI build really runs on PC: a code and three in-game actions, done on a recorded stream and watched by a person.",
    path: "/verify",
  },
  method: {
    title: "How GTA VI PC ports are scored",
    description:
      "What each score means, how claims are checked by independent testers and live challenges, how streams are found, and the fakes to avoid.",
    path: "/method",
  },
  canItRun: {
    title: "Can my PC run GTA 6? Your PC against PS5 and Xbox",
    description:
      "Pick your graphics card and processor to see which console version of GTA VI your PC matches: Xbox Series S, PS5 and Series X, or PS5 Pro. From benchmarks, not TFLOPS.",
    path: "/can-i-run-it",
  },
  launcher: {
    title: "VILauncher by VIPortLive: install, update and play community GTA VI projects",
    description:
      "The free, open-source launcher from VIPortLive. Pick a project from our board, and VILauncher installs the tools, builds it, keeps it updated and starts it with your own game files. Windows, macOS and Linux.",
    path: "/projects/launcher",
  },
  download: {
    title: "GTA VI on PC download: the FitGirl repack, unpacked",
    description:
      "How to get FitGirl's repack of the leaked Xbox Series GTA VI build: what it is, what it needs, the install steps, the torrent and every mirror, with direct part links.",
    path: "/project/fitgirl-build",
  },
  top20: {
    title: "GTA VI on PC: the top 20 builds",
    description:
      "How far GTA VI runs on PC, all fan builds combined, and the top 20 by score. Updated with the board.",
    path: "/top-20",
  },
  mods: {
    title: "GTA VI PC mods: launchers, menus and fixes",
    description:
      "Open-source mods for the GTA VI PC builds: what each does, its licence and latest release, and which builds testers say it works on.",
    path: "/mods",
  },
  fps: {
    title: "GTA VI PC builds: an fps estimate for your graphics card",
    description:
      "Pick your graphics card and ray tracing on or off to see roughly how each fan build of GTA VI would run on it, worked out from testers' averages. An estimate, not a measurement.",
    path: "/fps",
  },
}

export function projectMeta(s: Standing) {
  const status = s.nuked
    ? `Taken offline on ${utcDay(s.nuked)}. Last claim`
    : s.isPrivate
      ? "A private build. Claims"
      : "Claims"
  return {
    title: `${s.name}: progress running GTA VI on PC`,
    description: clip(
      `${status} “${s.stage}” at ${s.score}%, scores ${s.rating}%. ${s.summary}`,
      200
    ),
    path: `/projects/${s.id}`,
  }
}

/** Intel titles repeat (a feed does that); pages that share one get the date to stay distinct. */
export const intelMeta = (item: IntelItem, all: IntelItem[]) => ({
  title:
    all.filter((i) => i.title === item.title).length > 1
      ? `${item.title} (${item.at.slice(0, 10)})`
      : item.title,
  description:
    all.filter((i) => i.oneLine === item.oneLine).length > 1
      ? `${item.oneLine} (${item.at.slice(0, 10)})`
      : item.oneLine,
  path: `/intelligence/${item.id}`,
  published: item.at,
})

export const articleMeta = (a: NewsArticle) => ({
  title: a.title,
  description: a.dek,
  path: `/news/${a.id}`,
  published: a.date,
})

/* ---------- Structured data: only what the page itself shows ---------- */

/** "<" is the only character that could end the script element. */
export const toJsonLd = (data: object) =>
  JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c")

export const websiteLd = () => ({
  "@type": "WebSite",
  name: SITE.name,
  url: pageUrl("/"),
  description: HOME.description,
  inLanguage: "en",
})

/** The trail shown above a page's title. The last step is the page itself. */
export const breadcrumbLd = (steps: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: steps.map(({ name, path }, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: pageUrl(path),
  })),
})

/** No author or publisher: neither is on record. */
export const articleLd = (a: NewsArticle) => ({
  "@type": "NewsArticle",
  headline: a.title,
  description: a.dek,
  articleSection: a.category,
  datePublished: a.date,
  inLanguage: "en",
  mainEntityOfPage: pageUrl(`/news/${a.id}`),
  ...(a.sources.length > 0 && {
    citation: a.sources.map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url })),
  }),
})

/** The race: ranked projects only, in the order shown. */
export const standingsLd = (projects: Pick<Project, "id" | "name" | "rank">[]) => ({
  "@type": "ItemList",
  name: "Standings of the projects trying to run GTA VI on PC",
  itemListElement: projects
    .filter((p) => p.rank !== null)
    .map((p) => ({
      "@type": "ListItem",
      position: p.rank,
      name: p.name,
      url: pageUrl(`/projects/${p.id}`),
    })),
})
