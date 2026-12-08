import assert from "node:assert/strict";
import { test } from "node:test";
import { dropped, placed, there } from "./pace.ts";

const steps = (from: number, to: number) => Array.from({ length: 201 }, (_, k) => from + ((to - from) * k) / 200);

test("put somewhere, a hand is quick to set off and slow to arrive; let fall, an arm is slow to set off and quick to arrive", () => {
  for (const pace of [placed, dropped]) {
    const values = steps(1, 3).map((x) => pace(1, 3, x));
    assert.equal(pace(1, 3, 0.5), 0);
    assert.equal(pace(1, 3, 1), 0);
    assert.equal(pace(1, 3, 3), 1);
    assert.equal(pace(1, 3, 9), 1);
    assert.ok(values.every((value, k) => k === 0 || value >= values[k - 1]!), "never going back");
    assert.ok(values[2]! < 0.005 && values[198]! > 0.995, "no jolt setting off or arriving");
  }
  assert.ok(placed(1, 3, 2) > 0.75, `most of the way by the middle: ${placed(1, 3, 2).toFixed(2)}`);
  assert.ok(dropped(1, 3, 2) < 0.25, `hardly begun by the middle: ${dropped(1, 3, 2).toFixed(2)}`);
});

test("there and back, the going and the coming back each take their own time, with no step where they meet", () => {
  const values = steps(0, 2).map((x) => there(0.5, 0.8, 1.6, x));
  assert.equal(there(0.5, 0.8, 1.6, 0.8), 1);
  assert.equal(there(0.5, 0.8, 1.6, 0.5), 0);
  assert.equal(there(0.5, 0.8, 1.6, 1.6), 0);
  assert.equal(there(0.5, 0.8, 1.6, 0.2), 0);
  assert.equal(there(0.5, 0.8, 1.6, 1.9), 0);
  assert.ok(values.every((value) => value >= 0 && value <= 1));
  const jumps = values.slice(1).map((value, k) => Math.abs(value - values[k]!));
  assert.ok(Math.max(...jumps) < 0.09, `no step over ${Math.max(...jumps).toFixed(3)}`);
});
