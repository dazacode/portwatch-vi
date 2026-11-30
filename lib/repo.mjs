// Where a project's code lives. A GitHub repo is written "owner/name", as upstream writes it. A repo on
// Codeberg carries its host: "codeberg.org/owner/name". Shared by the site and the scripts.

const GITHUB = /^[\w.-]+\/[\w.-]+$/
const CODEBERG = /^codeberg\.org\/[\w.-]+\/[\w.-]+$/i

/** "github", "codeberg", or null when the value isn't a repo we can link to. */
export const forgeOf = (/** @type {unknown} */ repo) =>
  typeof repo !== "string"
    ? null
    : GITHUB.test(repo)
      ? "github"
      : CODEBERG.test(repo)
        ? "codeberg"
        : null

export const isRepo = (/** @type {unknown} */ repo) => forgeOf(repo) !== null
export const isGitHubRepo = (/** @type {unknown} */ repo) => forgeOf(repo) === "github"
export const isCodebergRepo = (/** @type {unknown} */ repo) => forgeOf(repo) === "codeberg"

/** "owner/name" without the host. */
export const repoPath = (/** @type {string} */ repo) =>
  isCodebergRepo(repo) ? repo.split("/").slice(1).join("/") : repo

/** The repo's address without the scheme: "github.com/owner/name" or "codeberg.org/owner/name". */
export const repoAddress = (/** @type {string} */ repo) =>
  isCodebergRepo(repo) ? `codeberg.org/${repoPath(repo)}` : `github.com/${repo}`

/** The repo's web page. */
export const repoUrl = (/** @type {string} */ repo) => `https://${repoAddress(repo)}`

/** The forge a repo URL points at, for link text: "Codeberg" or "GitHub". */
export const forgeNameOfUrl = (/** @type {string} */ url) =>
  /^https:\/\/codeberg\.org\//i.test(url) ? "Codeberg" : "GitHub"

/** The forge's name for link text: "GitHub" or "Codeberg". */
export const forgeName = (/** @type {string} */ repo) =>
  isCodebergRepo(repo) ? "Codeberg" : "GitHub"
