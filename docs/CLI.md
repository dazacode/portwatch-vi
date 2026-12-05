# The editor CLI

`./pw` is the only safe way for a person or an agent to change the editorial data. It knows which
file a value belongs in, validates it, previews the score, and writes atomically. Hand-editing JSON is
still possible, but the CLI is faster and refuses mistakes a text editor won't.

- `data/tracker.json` is upstream's. Read it, never write it; the sync replaces it whole.
- Everything we decide goes in `data/overrides.json`: patches, added projects, articles, ignored
  candidates and the pick.
- A write is a patch: the value upstream had in `from`, ours in `to`. If upstream changes that value
  first, the patch lapses and `set` refuses to guess.

Read [EDITOR.md](../EDITOR.md) for the editorial rules and [docs/AUTOMATION.md](AUTOMATION.md) for how
the data reaches the site. The CLI enforces shapes, not judgement.

## Rules an agent must follow

1. **Dry run first** for anything that writes. Read the output, then repeat without `--dry-run`.
2. **Use `--json`** and branch on fields. Do not scrape the human output.
3. **Cite the source.** `find` needs `--url`; `news add` needs `--source`. An unsourced finding is a
   rumour.
4. **Never invent values.** Read the project's README, commits or a reputable outlet first.
   `story` and `render` use the written steps exactly; use `score --set` to see the result before
   saving.
5. **Run `./pw check` before committing.** It exits 3 on any error.
6. **Never commit `data/tracker.json`**, and never run `saveOverrides` by hand.
7. **Stop on a conflict.** Read `error.data.moved`, check upstream, then use `--rebase` only when
   our value is still right.
8. **Don't lower a value on judgement alone.** Put the suggested cut in the change line or summary
   (EDITOR.md, hard rule 6).

## Run it

```sh
./pw help
./pw status
./pw list --query zettrox
./pw show zettrox
```

Aliases: `projects` = `list`, `project` = `show`, `article` = `news`, `candidates` = `candidate`.

Global flags: `--json`, `--dry-run`, `--data <dir>`, `--root <dir>`, `--no-color`, `--quiet`.

`pnpm pw` works too, but pnpm prints a banner on stdout first. Machine calls should use `./pw`, or
`pnpm --silent pw`, so stdout is only the JSON envelope. `./pw` needs a POSIX shell; on Windows use
`pnpm --silent pw`.
Exit codes: `0` ok, `2` usage or invalid, `3` conflict or failed check, `4` locked, `5` internal.

## Machine contract

`--json` prints exactly one object and nothing else on stdout. Logs and warnings stay on stderr (and
in `warnings`).

```json
{
  "ok": true,
  "command": "set",
  "data": { "project": "zettrox", "changes": [{ "path": "gta.fps", "from": 2, "to": 2.5 }] },
  "warnings": [],
  "meta": {
    "version": "0.1.0",
    "dataDir": "/repo/data",
    "dryRun": false,
    "saved": true,
    "changes": []
  }
}
```

On failure `ok` is false and `error` carries `code`, `message`, `hint` and sometimes `data`:

```json
{
  "ok": false,
  "error": { "code": "ambiguous_project", "message": "…", "data": { "candidates": [] } }
}
```

Codes you must handle: `usage`, `invalid`, `not_found`, `ambiguous_project`, `conflict`, `locked`,
`bad_json`, `bad_tracker`, `bad_overrides`, `check_failed`.

## Reading

| Command                                                                                                                      | What it gives                                                  |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `status`                                                                                                                     | counts, tracker age, lapsed patches, leader                    |
| `list [--query t] [--stage k] [--code all\|public\|private] [--sort rank\|rating\|claimed\|stars\|name] [--limit n] [--all]` | one row per project with `id`, both scores and rank            |
| `show <id>`                                                                                                                  | values, our patch vs upstream, score parts, findings, evidence |
| `score <id> [--set k=v]...`                                                                                                  | the arithmetic, optionally for unsaved values                  |
| `diff`                                                                                                                       | every override, and which patches lapsed                       |
| `fields`                                                                                                                     | editable field names and allowed values                        |
| `schema [kind]`                                                                                                              | the same rules as machine-readable JSON                        |
| `check`                                                                                                                      | shape, value, article and patch validation                     |
| `doctor`                                                                                                                     | node, data directory, git identity, tracker age                |

Ids resolve exactly, then by repo, then by name, then by one unique substring. An ambiguous query
returns all candidates rather than guessing.

## Re-score a project

```sh
./pw show zettrox
./pw score zettrox --set gta.fps=2.5          # preview, nothing written
./pw set zettrox gta.fps=2.5 --dry-run        # preview with the assessed fields
./pw set zettrox gta.fps=2.5 --change "…"     # save
./pw check
./pw diff
```

`set` accepts `field=value` pairs. It writes `assessedAt` (today) and `assessedBy` (`claude` by
default) unless `--no-assessed`. If the claimed score moves by 0.5 or more, or a milestone changes,
it adds a `changes` line automatically; `--change "text"` overrides the wording and `--kind` picks
`up`, `down` or `new`.

Values:

- `gta.loads`, `boots`, `menu`, `world`, `playable`: `0`, `0.5` or `1`
- `gta.story`: `0`, `0.1`, `0.25`, `0.4`, `0.6`, `0.85`, `1`
- `gta.render`: `0`, `0.25`, `0.5`, `0.75`, `1`
- `gta.fps`: a number from 0 to 240
- `goalProof.fps`, `goalProof.render`, `goalProof.story`: an `https` link, or `null` (see Goals below)
- `gta.stability`: `unknown`, `constant`, `often`, `sometimes`, `rarely`, `stable`, or a number 0–1
- `summary`, `highlights` (max 3), `blockers` (max 3): JSON arrays for the lists
- `verification`: `self-reported` or `reproduced`
- Any patched field takes `upstream`: our value is dropped so upstream's shows, even a number off the written steps (`./pw set cgbj gta.story=upstream`)
- `manualScore`: a number or `null`, only for an owner's hand call
- `tier`: `tracked` or `watchlist`
- `mirror`: `owner/name` of a fork or unchanged mirror, or `null`. When upstream marks the repo missing
  (a 404 or a takedown), or drops it (`repo: null`), a project with a mirror stays in the race, links to the mirror and is not
  announced as down. It also lifts upstream's `nuked` on a missing repo. Set it only after reading the mirror: source only,
  the same code, no game files. Link the repository, never its releases.

An added project's `repo` (and any `mirror`) is `owner/name` on GitHub, `codeberg.org/owner/name` on
Codeberg or `git.gtahub.st/owner/name` on GTA HUB's Forgejo, whose read-only copies keep repos taken down
on GitHub (`git.gtahub.st/github/<owner>--<name>`). Codeberg repos get stars, pushes and takedown checks like GitHub ones; their issues and
commits aren't harvested yet.

An added project also takes `repo`, `branch`, `basedOn`, `related`, `evidence`, `publicLater`,
`avatar`, `byline`, `approach`, `target`, `nuked`, `stats`, `name` and `id`. `stats`, `id`, `repo`
and `branch` are upstream-owned on a tracked project and cannot be patched. `name` can be patched, for a
shown name such as "DexNom (Whiplash)"; links and change lines still match on the id.

## Projects only we publish

A project upstream does not list, including a private build with no code, is an `added` entry. `set`
writes that entry directly; there is no patch to conflict.

```sh
./pw added list
./pw added new rico --file effort.json      # id, name, summary, gta, blockers, stats
./pw added rm rico
```

The file is an effort object, the same shape as a `candidate track` file. A private build (`"repo":
null`) must also carry `basedOn` (the ids it builds on) and `evidence` (how we know it works). Defaults
are `tier: "tracked"`, `verification: "self-reported"` and an empty `stats`. A private build is unranked
on the site; give it its `repo` when the code goes public, and it joins the race on that code.

## Goals: Playable and Story beaten

Upstream's `playable` stage shows as **Runnable** on our site: a character can be moved, at any speed.
The key and the points stay upstream's. Two goals of ours come after it (`lib/stages.mjs`):

| Goal                    | Needs                                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| Playable (`smooth`)     | `gta.fps` 20 or more and `gta.render` 0.75 or more, with `goalProof.fps` and `goalProof.render` |
| Story beaten (`beaten`) | the same, and `gta.story` 0.85 or more with `goalProof.story`                                   |

A goal adds no points. It is reached only with a link for everything it needs: a recording that shows
it, or a report by someone outside the project. A README saying so isn't evidence. `show` lists what is
missing.

```sh
./pw set zettrox gta.fps=24 gta.render=0.75 goalProof.fps=https://… goalProof.render=https://… --dry-run
```

## Findings

```sh
./pw find zettrox --text "The boat reaches the bridge." --url https://… --source "From onyx's post of 25 Nov."
./pw find zettrox --index 2 --text "Corrected wording." --url https://…
./pw find zettrox --remove --index 4
./pw find zettrox --clear
```

`--url` must be `https`. The source note is optional but encouraged; `--clear-source` removes it.
Duplicate text is refused.

## Articles

```sh
./pw news list
./pw news show 2026-11-25-zettrox-no-crashes
./pw news add \
  --title "…" --dek "…" --category Port \
  --body "paragraph one" --body "paragraph two" --body "paragraph three" \
  --source "GitHub|the repo|https://github.com/owner/repo"
./pw news set <id> title="…"
./pw news rm <id>
```

Categories: `Leak`, `Takedown`, `Legal`, `Security`, `Official`, `Port`, `Safety`.
`--by` is `claude` (default), `report` or `owner`. Body: 2–5 paragraphs, 120–220 words in total.
An `--id` may be given; otherwise it is `<date>-<slug of title>` and can never be reused.

Upstream articles can be edited or removed. Editing keeps the id and shadows the upstream copy;
removal is recorded in `removedNews`, so it survives the next sync. Default `image` is `null`; use
`--image <url> --credit <outlet> --link <page>` for a source's `og:image`. A leaked-game or Discord
screenshot still belongs in no article image.

## Intelligence

The discovery ledger. The contract is [INTEL-DESK.md](INTEL-DESK.md); the rules are
[INTELLIGENCE.md](INTELLIGENCE.md).

```sh
./pw intel queue --json
./pw intel show <id> --json
./pw intel source <id> --url https://… --outlet "…" --title "…" --excerpt "…"
./pw intel publish <id> --note "why" --by claude
./pw intel hold <id> --reason "…"
./pw intel retract <id> --reason "…"
./pw intel verify
./pw intel rebuild
./pw intel audit               # list past audit findings; run `node scripts/intel-audit.mjs` for a pass
```

Every write takes `--dry-run` and returns `meta.saved`. `publish` refuses a report whose numbers are not
in a source. `retract` keeps the item and its report. Never edit `data/intel.json` by hand: `verify` fails
the hash chain, and the next run refuses to write.

## Candidates

```sh
./pw candidate list --kind effort
./pw candidate show owner/repo
./pw candidate ignore owner/repo --reason "copy of owner/other"
./pw candidate unignore owner/repo
./pw candidate track owner/repo --file effort.json
```

`ignore` also removes it from the visible inbox by recording it in `decided`. A repo the scout never queued
(a lure the harvester listed, say) needs `--force`. Every ignored or flagged repo is left out of the
site's "Found on GitHub" list. `track` promotes it:
the file holds an effort object (`id`, `name`, `summary`, `blockers`, `gta`, …) and the candidate's
stats are copied in. It also accepts an ignored repo, with a warning; set its `stats` afterwards. See `./pw fields` and `show` an existing project for the shape.

## Pick

```sh
./pw pick set cgbj --reason "Closest picture to the console; not ranked because the code is private."
./pw pick add belobug --reason "…"     # the next place, in the order you add them
./pw pick clear
./pw pick show
```

The pick is only a placement. It never changes a score, and every placed row shows its reason. A private
build shows its place only where private builds are ranked; a public one is placed in both lists.

## Conflicts, locks and backups

A patch's `from` must still be what upstream says. If it isn't, `set` exits 3 with `error.data.moved`.
Read upstream first; if our value still applies, repeat with `--rebase` to move `from` onto the
current value. Without `--rebase`, nothing is written. `find` takes `--rebase` too. When several
fields lapsed and all our values still stand, `./pw rebase <id> --dry-run` then
`./pw rebase <id>` moves the whole patch without re-entering values.

Only one writer runs at a time (`data/.pw/lock`). A lock older than 60 seconds is taken over. Every
write saves the previous file to `data/.pw/backups/` (last 10, git-ignored); copy one back with
`cp` if a write needs undoing. Nothing but `data/overrides.json` is written.

## Publish

The CLI never commits or pushes. The site reads `data/overrides.json` from `main`, so a commit of that
file alone needs no deploy. GitHub tells the site, and the next visit shows it.

The hourly editor ([EDITOR.md](EDITOR.md)) does the same steps itself, for the parts that can be read from
the harvest; a person still owns the standing rules and anything that needs eyes.

```sh
git pull                                  # the site reads upstream live, so start from the newest copy
./pw set zettrox gta.fps=2.5
./pw check
git commit data/overrides.json -m "…"
git push origin HEAD:main
```

The scout also writes this file. If the push is refused, `git pull --rebase`, run `./pw check` and push
again. shasta rebuilds the site whenever anything outside `data/` changed since its last deploy
(`viportlive-update.timer`, every 3 minutes).

## Troubleshooting

| Symptom         | Do                                                        |
| --------------- | --------------------------------------------------------- |
| `bad_tracker`   | restore `data/tracker.json` from git or wait for the sync |
| `bad_overrides` | `git checkout data/overrides.json` or fix the shape       |
| `conflict`      | read upstream, then `--rebase` or reword the patch        |
| `locked`        | wait, or delete `data/.pw/lock` when nothing is running   |
| `check_failed`  | fix every listed `error`; warnings are judgement calls    |
| `internal`      | run `./pw doctor`, then `pnpm test`                       |

Tests for the CLI are in `tests/cli.test.ts` and `tests/cli-overrides.test.ts`; both run against a
temporary data directory, so they never touch the real files.
