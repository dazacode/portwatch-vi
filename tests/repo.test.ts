import { describe, expect, it } from "vitest"
import {
  forgeName,
  forgeNameOfUrl,
  forgeOf,
  isGitHubRepo,
  isRepo,
  repoAddress,
  repoPath,
  repoUrl,
} from "@/lib/repo.mjs"
import { isPrivateBuild } from "@/lib/scoring.mjs"

describe("repo forges", () => {
  it("reads a bare owner/name as GitHub", () => {
    expect(forgeOf("Zettrox/ztrx")).toBe("github")
    expect(repoUrl("Zettrox/ztrx")).toBe("https://github.com/Zettrox/ztrx")
    expect(forgeName("Zettrox/ztrx")).toBe("GitHub")
  })

  it("reads codeberg.org/owner/name as Codeberg", () => {
    const repo = "codeberg.org/someone/whipcream"
    expect(forgeOf(repo)).toBe("codeberg")
    expect(isRepo(repo)).toBe(true)
    expect(isGitHubRepo(repo)).toBe(false)
    expect(repoPath(repo)).toBe("someone/whipcream")
    expect(repoAddress(repo)).toBe("codeberg.org/someone/whipcream")
    expect(repoUrl(repo)).toBe("https://codeberg.org/someone/whipcream")
    expect(forgeName(repo)).toBe("Codeberg")
    expect(forgeNameOfUrl(repoUrl(repo))).toBe("Codeberg")
  })

  it("reads git.gtahub.st/owner/name as GTA HUB", () => {
    const repo = "git.gtahub.st/github/DexNom--VIctory"
    expect(forgeOf(repo)).toBe("gtahub")
    expect(isRepo(repo)).toBe(true)
    expect(isGitHubRepo(repo)).toBe(false)
    expect(repoPath(repo)).toBe("github/DexNom--VIctory")
    expect(repoAddress(repo)).toBe("git.gtahub.st/github/DexNom--VIctory")
    expect(repoUrl(repo)).toBe("https://git.gtahub.st/github/DexNom--VIctory")
    expect(forgeName(repo)).toBe("GTA HUB")
    expect(forgeNameOfUrl(repoUrl(repo))).toBe("GTA HUB")
  })

  it("refuses anything else", () => {
    for (const r of [
      null,
      "",
      "owner",
      "gitlab.com/a/b",
      "https://codeberg.org/a/b",
      "https://git.gtahub.st/a/b",
    ]) {
      expect(isRepo(r)).toBe(false)
    }
  })

  it("puts a Codeberg project in the race", () => {
    const e = { repo: "codeberg.org/someone/whipcream" }
    expect(isPrivateBuild(e)).toBe(false)
  })
})
