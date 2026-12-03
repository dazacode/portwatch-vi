import { readFileSync, writeFileSync } from "node:fs"

const text = readFileSync(process.argv[2], "utf8")

const grab = (host) => {
  const out = []
  const re = new RegExp(`https://${host.replaceAll(".", "\\.")}/[^)\\s]+`, "g")
  for (const m of text.matchAll(re)) if (!out.includes(m[0])) out.push(m[0])
  return out
}

const datanodes = grab("datanodes.to")
const filekeeper = grab("filekeeper.net")
const magnet = text.match(/magnet:\?[^)\s]+/)[0]
const page = text.match(/https:\/\/1337x\.to\/torrent\/[^)\s]+/)[0]
const arr = (a) => a.map((u) => `    "${u}",`).join("\n")

const src = `/** The FitGirl repack of the leaked Xbox Series build, as her page of 3 December 2026 lists it.

A link-out page: FitGirl hosts the files, we only list the mirrors she published. Copy the parts again
when she redoes them, and keep the source page as the authority. */
export const REPACK = {
  number: 7381,
  title: "Grand Theft Auto VI",
  version: "v1.0.2.1",
  edition: "Xbox Series Recompile + Americas Launcher",
  company: "Rockstar Games",
  genres: ["Action", "Shooter", "Driving", "Open world", "Third-person", "3D"],
  languages: "RUS / ENG / MULTI13",
  page: "https://fitgirl-repacks.site/grand-theft-auto-6-xbox-recompile/",
  at: "2026-12-03",
  launcher: {
    name: "Americas Launcher",
    version: "2.1.0",
    repo: "https://github.com/isaac-btw/AmericasLauncher",
  },
  sizes: { dump: "208.6 GB", original: "208.8 GB", download: "147.4 GB", installed: "208.8 GB" },
  ram: "8 GB",
  install: "1 to 2.5 hours",
  torrent: {
    page: "${page}",
    magnet: "${magnet}",
  },
  paste: {
    datanodes:
      "https://paste.fitgirl-repacks.site/?26711831da6ed972#EMLHRi5zriadUt42GrvJx2qmzdbEze4d3V3JbZPEXW59",
    filekeeper:
      "https://paste.fitgirl-repacks.site/?fa7fb4efaac233b9#FMozkYFPpxT6VjaCpksLMvzENuyYFzrsJPafDxY9xosF",
  },
  other: [
    {
      name: "RuTor",
      url: "https://rutor.info/torrent/1117269/grand-theft-auto-vi-6-v-1.0.2.1-recomp-2026-pc-repack-ot-fitgirl",
    },
    { name: "Tapochek.net", url: "https://tapochek.net/viewtopic.php?p=3153825" },
  ],
  mirrors: [
    {
      name: "DataNodes",
      note: "Speed and usability, made for a download manager",
      paste: "datanodes",
      parts: [
${arr(datanodes)}
      ],
    },
    {
      name: "FileKeeper.net",
      note: "A newer hoster",
      paste: "filekeeper",
      parts: [
${arr(filekeeper)}
      ],
    },
  ],
}

export const FEATURES = [
  "Based on the Xbox Series S/X v1.0.2.1 dump (208.6 GB), with Americas Launcher 2.1.0 applied over it",
  "100% lossless and MD5 perfect: every file is identical to the original after installation",
  "Nothing ripped, nothing re-encoded",
  "Compressed from a cumulative 208.8 GB to a 147.4 GB download",
  "An integrity check after installation, so you can tell whether it went right",
  "The language can be changed in the game settings",
  "Uses Razor12911's XTool library, and needs 8 GB of free RAM (virtual memory included) to install",
]

export const STEPS = [
  "Run the Americas Launcher as administrator.",
  "In the Settings tab, choose the game folder: \`game\`, inside the folder you installed the repack to.",
  "In the Settings tab, choose the game exe: \`game_scarlett_master.exe\`, inside that \`game\` folder.",
  "Pick a runner, press Update Source, then Build. Once it has built, adjust that runner's settings and try the game.",
]
`

writeFileSync("lib/repack.ts", src)
console.log({ datanodes: datanodes.length, filekeeper: filekeeper.length, bytes: src.length })
