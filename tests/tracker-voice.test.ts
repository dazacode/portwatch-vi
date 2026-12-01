import { describe, expect, it } from "vitest"
import { confidence, seenByTracker, seenOutside } from "@/lib/verification.mjs"

const gta = { loads: 1, boots: 1, menu: 1, world: 1, playable: 1 }

describe("another tracker's own run", () => {
  it("is one voice up to the furthest stage fully claimed", () => {
    expect(seenByTracker({ verification: "reproduced", gta })).toEqual([
      { kind: "tracker", by: "tracker", outcome: "reached", stage: "playable" },
    ])
    expect(
      seenByTracker({ verification: "reproduced", gta: { ...gta, playable: 0 } })[0].stage
    ).toBe("world")
  })

  it("needs the project marked reproduced", () => {
    expect(seenByTracker({ verification: "self-reported", gta })).toEqual([])
    expect(seenOutside({ verification: "self-reported", gta })).toEqual([])
  })

  it("weighs like PortWatch's own check, and isn't verified alone", () => {
    const tracker = confidence(seenByTracker({ verification: "reproduced", gta }), "world")
    const portwatch = confidence(seenOutside({ verification: "portwatch", gta }), "world")
    expect(tracker).toBe(portwatch)
    expect(tracker).toBeLessThan(0.7)
  })
})
