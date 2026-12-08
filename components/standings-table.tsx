import Link from "next/link"
import { Ladder } from "@/components/ladder"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { compact } from "@/lib/format"
import { scoreBasis } from "@/lib/lab"
import type { Standing } from "@/lib/tracker"
import { cn } from "@/lib/utils"

const status = (s: Standing) =>
  s.nuked ? "Taken offline" : s.missing ? "Repo not reachable" : s.isPrivate ? "Private build" : ""

export function StandingsTable({
  rows,
  detailed = false,
}: {
  rows: Standing[]
  detailed?: boolean
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-0">Project</TableHead>
          <TableHead className="hidden sm:table-cell">Reached</TableHead>
          <TableHead className="hidden sm:table-cell">Steps</TableHead>
          <TableHead className="hidden text-right md:table-cell">FPS</TableHead>
          <TableHead className="hidden text-right md:table-cell">Commits, 7 days</TableHead>
          <TableHead className="hidden text-right md:table-cell">Stars</TableHead>
          <TableHead className="text-right">Claimed</TableHead>
          <TableHead className="pr-0 text-right">Score</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((s) => (
          <TableRow
            key={s.id}
            className={cn("[&>td]:align-top", s.nuked && "text-muted-foreground")}
          >
            <TableCell className="pl-0 whitespace-normal wrap-anywhere">
              <Link
                href={`/projects/${s.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                <span translate="no">{s.name}</span>
              </Link>
              <span className="block text-xs text-muted-foreground sm:hidden">{s.stage}</span>
              <span className="block text-xs text-muted-foreground">{status(s)}</span>
              {detailed && (
                <span className="mt-1 block max-w-prose text-sm text-muted-foreground">
                  {s.summary}
                </span>
              )}
            </TableCell>
            <TableCell className="hidden sm:table-cell">{s.stage}</TableCell>
            <TableCell className="hidden sm:table-cell">
              <Ladder steps={s.steps} />
            </TableCell>
            <TableCell className="hidden text-right md:table-cell">{s.fps || "–"}</TableCell>
            <TableCell className="hidden text-right md:table-cell">
              {s.commits7d === null ? "–" : s.commits7d >= 100 ? "100+" : s.commits7d}
            </TableCell>
            <TableCell className="hidden text-right md:table-cell">
              {s.stars === null ? "–" : compact(s.stars)}
            </TableCell>
            <TableCell className="text-right text-muted-foreground">{s.score}%</TableCell>
            <TableCell className="pr-0 text-right font-semibold">
              {s.rating}%
              <span className="block text-xs font-normal whitespace-nowrap text-muted-foreground">
                {scoreBasis(s, true)}
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
