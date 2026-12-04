// Where a project's code lives. A GitHub repo is written "owner/name", as upstream writes it. A repo on
// another forge carries its host: "codeberg.org/owner/name" on Codeberg, "git.gtahub.st/owner/name" on
// GTA HUB's Forgejo, which keeps read-only copies of repos taken down on GitHub. Shared by the site and the scripts.

const GITHUB = /^[\w.-]+\/[\w.-]+$/

/** Forges written with their host, by the name forgeOf returns. Both run Forgejo. */
export const HOSTED = {
  codeberg: { host: "codeberg.org", name: "Codeberg" },
  gtahub: { host: "git.gtahub.st", name: "GTA HUB" },
}

const HOSTED_RE = Object.entries(HOSTED).map(
  ([forge, { host }]) =>
    /** @type {const} */ ([
      forge,
      new RegExp(`^${host.replace(/\./g, "\\.")}\\/[\\w.-]+\\/[\\w.-]+$`, "i"),
    ])
)

/** "github", "codeberg", "gtahub", or null when the value isn't a repo we can link to. */
export const forgeOf = (/** @type {unknown} */ repo) => {
  if (typeof repo !== "string") return null
  if (GITHUB.test(repo)) return "github"
  return HOSTED_RE.find(([, re]) => re.test(repo))?.[0] ?? null
}

export const isRepo = (/** @type {unknown} */ repo) => forgeOf(repo) !== null
export const isGitHubRepo = (/** @type {unknown} */ repo) => forgeOf(repo) === "github"
export const isCodebergRepo = (/** @type {unknown} */ repo) => forgeOf(repo) === "codeberg"
export const isGtaHubRepo = (/** @type {unknown} */ repo) => forgeOf(repo) === "gtahub"

/** The hosted forge a repo is on, or undefined for GitHub. */
const hostedOf = (/** @type {string} */ repo) => {
  const forge = forgeOf(repo)
  return forge && forge !== "github"
    ? HOSTED[/** @type {keyof typeof HOSTED} */ (forge)]
    : undefined
}

/** "owner/name" without the host. */
export const repoPath = (/** @type {string} */ repo) =>
  hostedOf(repo) ? repo.split("/").slice(1).join("/") : repo

/** The repo's address without the scheme: "github.com/owner/name", "codeberg.org/owner/name", … */
export const repoAddress = (/** @type {string} */ repo) => {
  const hosted = hostedOf(repo)
  return hosted ? `${hosted.host}/${repoPath(repo)}` : `github.com/${repo}`
}

/** The repo's web page. */
export const repoUrl = (/** @type {string} */ repo) => `https://${repoAddress(repo)}`

/** The forge a repo URL points at, for link text: "Codeberg", "GTA HUB" or "GitHub". */
export const forgeNameOfUrl = (/** @type {string} */ url) =>
  Object.values(HOSTED).find(({ host }) => url.toLowerCase().startsWith(`https://${host}/`))
    ?.name ?? "GitHub"

/** The forge's name for link text: "GitHub", "Codeberg" or "GTA HUB". */
export const forgeName = (/** @type {string} */ repo) => hostedOf(repo)?.name ?? "GitHub"
