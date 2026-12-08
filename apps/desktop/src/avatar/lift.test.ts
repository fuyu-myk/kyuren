import assert from "node:assert/strict";
import { test } from "node:test";
import { lifting } from "./lift.ts";

test("an arm goes up shoulder first, its elbow and then its hand still giving as it arrives, with no jump", () => {
  const times = Array.from({ length: 241 }, (_, k) => k / 80);
  const most = (part: "shoulder" | "elbow" | "wrist") => times.reduce((best, w) => (lifting(1, 2, w)[part] > lifting(1, 2, best)[part] ? w : best), 0);
  assert.ok(most("shoulder") < 1.5 && 1.5 < most("elbow") && most("elbow") < most("wrist"), "each joint at its most later than the one above it");
  assert.equal(lifting(1, 2, 2).up, 1);
  assert.ok(lifting(1, 2, 2).elbow > 0.1 && lifting(1, 2, 2).wrist > lifting(1, 2, 2).elbow, "arrived, her elbow and hand are still coming");
  for (const w of [0.8, 2.5]) assert.deepEqual(lifting(1, 2, w), { up: w < 1 ? 0 : 1, shoulder: 0, elbow: 0, wrist: 0 });
  for (let k = 1; k < times.length; k++) {
    const [was, now] = [lifting(1, 2, times[k - 1]!), lifting(1, 2, times[k]!)];
    for (const part of ["up", "shoulder", "elbow", "wrist"] as const) assert.ok(Math.abs(now[part] - was[part]) < 0.06, `${part} at ${times[k]}`);
  }
});
