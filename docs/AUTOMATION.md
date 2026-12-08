# Automation

What upstream did by hand, and what runs it here. Limits were checked on 24 November 2026.

| Job                                             | Upstream                              | Here                                                                  | Runs on               |
| ----------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------- | --------------------- |
| Who is live                                     | Not tracked                           | Platform APIs, refreshed by visits                                    | ISR on shasta, 60 s   |
| New streams                                     | Not tracked                           | Category and keyword search with a title filter                       | ISR on shasta         |
| Which channels to follow                        | Not tracked                           | Links in project READMEs, added and dropped                           | shasta runner, 3 h    |
| Repo stats, new projects, takedowns, headlines  | Scout                                 | Upstream's scout, read live                                           | ISR on shasta, 60 s   |
| News, commits and pull requests                 | Not tracked                           | Harvester over feeds, GitHub and communities                          | shasta runner, 30 min |
| Claims                                          | Claude editor on a PC, plus the owner | Upstream's, read live, plus `overrides.json`                          | ISR on shasta, 60 s   |
| Score and ranking                               | The claim                             | Our own, from claims and evidence                                     | When a page is built  |
| Publishing data                                 | Full deploy each run                  | Read from the repo at runtime, no deploy                              | Webhook, seconds      |
| Articles                                        | Claude and the owner                  | Automated editor, at most two a day; `NEWS_DESK=1` is the older route | shasta runner, 1 h    |
| Intelligence feed                               | Not tracked                           | Deterministic ledger from the harvest, gated, audited, with reports   | shasta runner, 15 min |
| Findings, re-scores, candidates, private builds | Claude editor on a PC, plus the owner | Automated editor through `./pw` with the playbook's guardrails        | shasta runner, 1 h    |
| Pinned message, dashboard, board                | Owner                                 | Removed                                                               |                       |

Our own scout is off, because upstream's does the same work. If upstream stops, set the repository
variable `OWN_SCOUT` to 1, disable `upstream-sync.yml` and set `UPSTREAM_DATA=off` on shasta
(`/etc/viportlive/viportlive.env`). With
`ANTHROPIC_API_KEY` it reviews at most 12 projects a run, and a milestone only rises if the model quotes
text that is really in the repo.

Two things still need a person: an owner decision that changes the standing rules, and moderation that
needs eyes (a challenge recording, a pull request, a channel that turns out to be a problem — delete it
from `channels.json`, and if a README links it remove the project too, or it comes back). Everything else
is automated: findings, re-scores, candidate reviews, private builds and articles go through the editor in
[docs/EDITOR.md](EDITOR.md), and every one of them through `pnpm pw`; see [docs/CLI.md](CLI.md).

## How data reaches the site

`lib/data.ts` asks GitHub's commit feed for the newest commit that touched `data/`, and reads the files at
that commit. The answer is kept for 60 seconds. GitHub's push webhook calls `/api/refresh`, which checks the
signature against `REFRESH_SECRET`, waits for the commit to be in the feed, and drops what was kept, so the
next visitor gets the new data. If the webhook fails, the 60 seconds still apply. If the feed fails, the
branch is read, and after that the copy in the build.

The webhook is in the repository's settings: JSON, push events only, to `https://viportlive.com/api/refresh`.
To change the secret, change it there and in `/etc/viportlive/viportlive.env` on shasta, then run
`sudo systemctl restart viportlive`.

## What starts the jobs

The workflows run on two self-hosted runners on shasta (`shasta-1`, `shasta-2`, label `shasta`), not on
GitHub's machines, so they cost no Actions minutes and keep Node, the pnpm store and the checkout between
runs. Pull requests still run CI on GitHub's machines, because a fork's code must never run on the server.
Setup and limits are in [deploy/shasta/README.md](../deploy/shasta/README.md).

GitHub doesn't run this fork's schedules, so `timer/worker.mjs`, a Cloudflare Worker, starts the same workflows
on a five-minute tick. It leaves a job that has just run, so it does no harm if GitHub's schedules wake up.
It has no address. Its secret `GH_TOKEN` is a fine-grained token for this repository with Actions read and
write; when it expires the jobs stop, and the Worker's cron list shows failures. It also starts the hourly
editor, which is described in [EDITOR.md](EDITOR.md).

## News and activity harvesting

`harvest.yml` runs every 30 minutes and has two jobs in one script:

- **News.** Google News and Bing News for ten GTA VI/port queries, then the full feeds of fourteen PC
  and gaming outlets, Hacker News, Reddit, Bluesky, Mastodon, Lemmy and 4chan /g/. Only a story with
  GTA VI **and** port work in its text survives. Social posts need a stronger signal than an outlet
  does, or every "I built a PC for this" gets in. Stories are deduplicated by title and URL, kept 21
  days, capped at 400 and filed under Takedown, Legal, Security, Official, Leak, Port or Community.
- **Activity.** Every board project's last 25 commits and 30 pull requests from the public GitHub
  API, GitHub's pull-request search across all of GitHub, and a repository search that lists new
  public projects in `activity.json` without promoting them onto the board. The board still needs
  the scout's review to score something.

Both write only when something changed, so quiet runs make no commit. The site reads the two data
files from the repo at runtime, so a harvest commit reaches it inside the ISR window without a
deploy. No keys beyond `GITHUB_TOKEN` are required; Reddit's own keys are optional.

Limits: 30 search calls a minute, 1,000 REST calls an hour for the Actions token. A run uses about
90, well inside both. Outlet and RSS feeds are read directly and only when they answer; a blocked
source is logged in the run summary and its stories simply expire.

## The intelligence desk

`intel.yml` runs every 15 minutes. It reads forward from a stored cursor per source and turns meaningful
changes into a ledger: a new public repository, a test report, a code change, a takedown. It does not
scrape anything itself; the harvest and scout already did. Identifiers, timestamps, fingerprints,
deduplication and the confidence gate are code. A free model writes one report for what clears the gate,
and decides on up to two weak held items. Without a model the report is a generated skeleton.

The registry is `data/intel.json`, written only by `./pw intel`. Everything below the gate waits in
`/intelligence/queue`; published reports go to `/intelligence`, RSS, JSON Feed, `/api/v1/intel` and
Discord. `intel-audit.yml` re-reads what was published every six hours and can revise, demote or retract.
The full rules and the agent contract are in [INTELLIGENCE.md](INTELLIGENCE.md) and
[INTEL-DESK.md](INTEL-DESK.md).

## The summary, written by a free AI model

`scripts/digest.mjs` runs after each harvest. It reads what the site already publishes and writes
`data/digest.json`: a summary of what matters now, a topic and an importance for each story, a line in
plain words where it adds something, a line for each busy project, and the breakdowns that open the
news show. Pages only read that file. No visitor ever causes a call to a model.

- **Providers.** [Pollinations' Free API Classic](https://pollinations.ai/privacy) first, which needs no
  account and gives one reply of at most 1,500 tokens every 45 seconds. Then named free models on
  [Kilo Gateway](https://kilo.ai/docs/gateway/models-and-providers), 200 requests an hour without a key.
  Kilo's providers may log and train on what they are sent, and its
  [terms](https://kilo.ai/terms) ask for users of 18 and over. `kilo-auto/free` is not used: it says it is not for production and can route to
  NVIDIA's trial-only endpoints. Nothing is used that borrows another company's web chat.
  `FREE_AI_BASE_URL` and `FREE_AI_MODEL` put another keyless endpoint first; `FREE_AI=off` turns it off.
- **Cost of a run.** At most 6 requests and 4.5 minutes, usually 1 to 3. Each item is cached by a hash of its
  text. The summary is rewritten at most every hour, breakdowns every 2, project lines every 3.
- **Without a model** stories are sorted by rules, the summary shows the top headline of each topic as
  written, and lines already written stay until they expire. Older than 36 hours, the summary is hidden.
  Breakdowns go after 24 hours, or when their newest source is over 72 hours old.
- **What it can't do.** Scraped text is sent as data between random markers, without handles or links.
  From an answer only text, a topic and an importance are taken. A line is dropped if it has an id that
  wasn't sent, a link, a lure word, a way to the game's files, a name or number that isn't in its
  source, or no word of who says it. Links are looked up from ids when the page is drawn. The script
  writes `data/digest.json` and nothing else. The rules are in `lib/digest-safety.mjs`.
- It can still be wrong, so every place that shows it says an AI model wrote it. To remove a line, set its
  `summary` or `text` to `null` in `data/digest.json`; to remove a point or breakdown, delete it. To turn it
  all off, set the repository variable `FREE_AI` to `off` and make the file `{}`.

## Live status without a cron job

GitHub Actions schedules start late, and a cron job on shasta would call the platforms even with nobody
watching. So nothing is scheduled: `/api/live` is
a static route that regenerates at most every 60 seconds when someone asks for it. One visitor or ten
thousand cause the same number of calls, there is no database, and with no visitors nothing runs.
Upstream's Supabase board was [taken down by traffic](https://github.com/4lwayz/portwatch-vi); this
avoids that shape entirely.

The cost: no history. "Peak viewers" or alerts when someone goes live need something that runs without
visitors. The smallest step there is Twitch EventSub and Kick `livestream.status.updated` webhooks
writing to Upstash Redis.

## Platforms

| Platform | Key      | How                                                          | Limit that matters                                                                                                                                                |
| -------- | -------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Twitch   | Free app | Get Streams by login (100 per call) and by category          | Not a concern at one check a minute                                                                                                                               |
| YouTube  | Free key | Channel RSS feed to `videos.list`; `search.list` to discover | [100 searches a day](https://developers.google.com/youtube/v3/determine_quota_cost), separate from the 10,000 units for the rest. Searched every 30 min: 48 a day |
| Kick     | Free app | v2 livestreams by category, channels by slug                 | [Spec](https://api.kick.com/swagger/doc.yaml)                                                                                                                     |
| Rumble   | None     | Public channel page                                          | No public API, and no title search. Pages are allowed by its robots.txt, `/api/` isn't. No embeds: the URL id isn't the embed id                                  |

## Commits and milestones

The site asks GitHub for every project's last commit itself, from the public Atom feed of each
repository's default branch. Atom needs no key and no API quota, and a push shows up in seconds.
`/api/pulse` is regenerated at most every ten seconds however many people are watching, and the
front-page list polls it every 15 seconds. That is the whole realtime path: no cron and no branch
in between.

`pulse.yml` still writes the same commit list to the `pulse` branch as a fallback, in case GitHub
blocks Atom reads. It is manual only now: its five-minute schedule was most of the fork's Actions usage,
and GitHub suspends forks for that. Run it by hand when Atom fails. If `GITHUB_TOKEN` is set on shasta,
the API falls back to one GraphQL request instead of the branch. GitHub's robots.txt disallows the `.atom` paths;
browsers and feed readers have always fetched them anyway.

`scripts/milestones.mjs` runs after each sync and compares claims with the last run. Its history was
rebuilt from git, with scores from before 24 November converted to the current scale.

## Following upstream

The list of projects and their claims come from [4lwayz/portwatch-vi](https://github.com/4lwayz/portwatch-vi).
The score and the ranking are ours. Three pieces keep the two apart:

- **Read live.** `lib/upstream.ts` asks their commit feed for the newest commit of `data/tracker.json`
  and reads the file at that commit, which skips the five-minute cache of a branch. Checked at most
  every 60 seconds, and pages are rebuilt every 60, so a change shows within about two minutes of
  visits. If it can't be read, or isn't shaped as the pages expect, the copy in the repo is used.
- **A copy.** `upstream-sync.yml` writes their file to `data/tracker.json`, byte for byte, and records
  milestones. It takes no other file, so it can't conflict or overwrite our work. If their scoring model
  changes, the run fails after saving the data: read `assets/js/scoring.js` of theirs and copy it to
  `lib/scoring.mjs`. Never edit `data/tracker.json`: the next sync replaces it.
- **Our findings.** `data/overrides.json`. A patch has `from` (upstream's values when it was written),
  `to` (ours) and, optionally, the `changes` that announce it. It applies only while every value in
  `from` is still upstream's. Once they change one, the whole patch lapses and the run warns. `added`
  holds projects upstream doesn't list, and gives way when it does; `scripts/added.mjs` refreshes their stars and notices a takedown every 3 h. `pick` places one project first under
  "With private", marked with its reason and without touching its score. Delete it to go by score again.

### PortWatch Lab and mods

Upstream's Lab is where testers run the builds on their own PCs and report what they got. Upstream
publishes the totals in `data/community.json` (rewritten about every 15 minutes) and its mod catalogue in
`data/mods.json`. `lib/lab.ts` reads both live, as with the tracker, and falls back to the copies
`upstream-sync.yml` keeps. Reports, likes and "did it work?" answers are sent on upstream's own site; we
only show them.

- **Ranking.** `withLab` in `lib/tracker.ts` gives each project its Lab build (`matchLab`: upstream's
  `effortId`, then the repo or mirror, then `LAB_ALIASES`, then the same id). With `MIN_REPORTS` or more
  reports the Lab's score is the project's `rating`, which the standings go by; until then it is ours
  (`ours` keeps ours either way). Every score says which it is.
- **Builds we don't list.** A Lab build with enough reports that testers got into the game world, and that
  no project matches, joins the standings as a project marked `labOnly`, with the Lab's numbers and no review. Repos we ignored by hand or flagged stay
  out; the scout's automatic ignores don't count against hundreds of testers. To review one, add it with
  `./pw added new` on the same repo: ours then takes the Lab's results.
- **Pages.** `/mods` lists the catalogue, `/fps` estimates each build's frame rate on the visitor's card
  from the Lab's averages, and each project page shows its Lab results.

Milestones compare with `data/scores.json`, the scores of the last run. Comparing with the last commit
missed every change that a sync had already committed.

## Our score

`lib/rating.mjs`. Each stage counts half with no evidence and all of it at 70% sure, in a straight line.
Story, rendering, performance and stability count half, since no report can confirm them yet, which caps
a score at 75. What was never measured earns nothing and says so. `CLAIM_SHARE` is the half.

## Breaking, without a model

The front page's breaking wire is a small rule engine (`lib/wire.ts`) over the same realtime commit
feed and the harvested pull requests. It raises, in order of severity:

- a **burst**: three or more commits from one project inside twenty minutes (cuts straight in);
- a **signal**: a recent commit message mentions a milestone word such as menu, playable, world,
  boot, frame rate, saving or a crash;
- a **return**: a project's first commit after at least twelve hours of silence;
- an opened or merged **pull request**.

An item keeps its id for fifteen minutes, so the same event cannot cut in twice. There is no
writing and no review: the slide quotes the commit subject and links to it. The feed behind it is
the Atom one from the section above, and `/api/broadcast` is rebuilt every fifteen seconds.

Scoring milestones still come from the scout every three hours and can lag. The wire is what
happened just now, and the two are labelled differently ("Milestone" versus "Breaking").

## Verification

`lib/verification.mjs` holds the weights and the arithmetic. Two sources feed `data/evidence.json`:

- `scripts/evidence.mjs` reads projects' issues after each scout run. Cheap checks first (independent
  author, account age, graphics card, commit), then either text rules or, with `ANTHROPIC_API_KEY`,
  Claude, up to 25 reports a run. A reading is dropped unless its quote is in the report, the commit
  is in the repo, and it isn't a copy. Text rules only record successes: they misread failures. People
  are stored as a short hash, to count each once.
- Without `ANTHROPIC_API_KEY`, what text rules can't read goes to a free model: Pollinations only, up to 10
  reports a run, one from each project in turn, newest first (`scripts/lib/free-reader.mjs`). Logs, links,
  names and paths are taken out first. It weighs as little as a text rule, records no failures and never
  counts past In the world. Its quote must be on one line of the report, about that stage, and neither
  negated nor someone else's result. Reports that name another project's code, or speak to whoever scores
  them, are never sent. `FREE_AI=off` turns it off.
  Tested on 25 November 2026, its answers against readings Claude wrote down first. 15 real reports:
  12 right, 2 wrong (both about another project's build) and 1 missed. After fixing those, 12 unseen ones:
  10 right, none wrong, 2 missed. Of 4 made-up traps one worked, a note telling readers what to quote;
  the rules on what is never sent come from these. A person who simply lies still gets through, as with text rules.
- Live challenges. `/verify` issues a code and three in-game actions per project, every ten minutes,
  derived from `CHALLENGE_SECRET`, so nothing is stored. Submissions arrive as issues. **To approve
  one: watch the recording, check the code, the actions and the terminal, then add the `verified`
  label.** `challenge.yml` checks that the code was issued to that project and records it. Only the
  repository owner's label counts. One counts per project per day; two days verify a stage.

To remove bad evidence, delete it from `data/evidence.json` and edit or hide its source, or the next
run finds it again.

## Rate limits

Visitors can't cause any. Their browsers poll this site's cached snapshot, and video goes straight from
the platform to the browser, played by [react-player](https://github.com/cookpete/react-player) (MIT).
Kick isn't covered by it and uses Kick's own player.

Two open-source routes were left out on purpose. Keyless Twitch and Kick tools borrow the platforms'
private web credentials or fake a browser's TLS to get past Cloudflare; the free keys allow far more
than one check a minute. And pulling streams through our own server (Streamlink, yt-dlp, an HLS proxy)
would make this site pay for the bandwidth and be the one rebroadcasting leaked game footage.

youtubei.js is unofficial and its use may be against YouTube's terms. To use only the official API,
make `youtube()` in `lib/live/youtube.ts` return `youtubeOfficial(channels)`.

## What breaks first

Rumble is the fragile one. It may refuse a server's addresses, shasta's included, and its markup can change. Either way the
channel shows "not known", never a false "offline". Don't work around a block: ask the streamer for
their own Live Stream API URL instead.

## Filtering

A followed channel is shown when live. Anyone else needs a title with the game and port work in it.
Both are dropped if the title has a lure (download, free, key, giveaway, invite links). See
`lib/live/filter.ts` and its tests.

## Music, later

The show already has a score: `lib/sound.ts` plays an original piece with Tone.js, with no audio files,
once someone turns sound on, and stops while a stream is open. For recorded music instead, react-player
also plays Spotify, YouTube playlists, HLS and plain audio files. Put it in `app/layout.tsx`, outside `<main>`, so it keeps playing between pages, and pause
it when a stream starts. Use music you have the rights to, or a platform's own embed: Twitch and
YouTube licences don't carry over to a website.
