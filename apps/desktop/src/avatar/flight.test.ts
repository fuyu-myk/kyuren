import assert from "node:assert/strict";
import { test } from "node:test";
import { feetBelow, hipsOf, settled, sprung } from "./flight.ts";

const MOMENT = 1e-6;
const near = (a: number, b: number, within = 1e-3) => Math.abs(a - b) <= within;

test("brought to rest, it starts from where it was as fast as it was going and ends where it is sent", () => {
  for (const [from, speed, to] of [[2, 5, 1], [0, -3, 4], [1, 0, 1]] as const) {
    for (const eased of [(t: number) => settled(from, speed, to, 8, t), (t: number) => sprung(from, speed, to, 9, 0.6, t)]) {
      assert.equal(eased(0), from);
      assert.ok(near((eased(MOMENT) - eased(0)) / MOMENT, speed), `starting at ${speed}`);
      assert.ok(near(eased(5), to), `ending at ${to}`);
    }
  }
});

test("sprung, it goes past where it is sent and comes back; settled, it does not", () => {
  const steps = Array.from({ length: 240 }, (_, k) => k / 120);
  assert.ok(Math.max(...steps.map((t) => sprung(0, 0, 1, 9, 0.6, t))) > 1.05);
  assert.ok(Math.max(...steps.map((t) => settled(0, 0, 1, 8, t))) <= 1);
});

test("her feet are below her hips along her own lean, and her hips above her feet", () => {
  const hips = hipsOf({ x: 100, y: 900 }, 0.4, 380);
  assert.ok(hips.x > 100 && hips.y < 900, "leaning to the right, her hips are right of her feet");
  const feet = feetBelow(hips, 0.4, 380);
  assert.ok(near(feet.x, 100, 1e-9) && near(feet.y, 900, 1e-9));
});
