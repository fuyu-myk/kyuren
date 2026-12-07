import assert from "node:assert/strict";
import { test } from "node:test";
import { CORNERS, cornerOf, ENTERED, entering, GONE, leaving, PULL_AT, type Corner, type Placement, type Screen } from "./entrance.ts";

const screen: Screen = { width: 1512, height: 982, rest: { x: 1290, y: 905 }, tall: 380, reach: 400 };
const island = { x: 756, bottom: 38 };

/// Along her body's line from her feet: the top of her head, or her hands held up.
const along = (at: Placement, length: number) => ({ x: at.x + Math.sin(at.tilt) * length, y: at.y - Math.cos(at.tilt) * length });
const head = (at: Placement) => along(at, screen.tall);
const inside = (point: { x: number; y: number }) => point.x > 0 && point.x < screen.width && point.y > 0 && point.y < screen.height;
const near = (a: number, b: number, within = 1) => Math.abs(a - b) <= within;

test("each corner is chosen by chance, and every chance lands on one", () => {
  const seen = new Set<Corner>([0, 0.3, 0.6, 0.99].map(cornerOf));
  assert.deepEqual([...seen].sort(), [...CORNERS].sort());
});

test("she starts out of sight, then her head comes out of the corner she was given, leaning in", () => {
  for (const corner of CORNERS) {
    const first = head(entering(0, corner, screen, island));
    assert.ok(!inside({ x: first.x, y: first.y + (corner.startsWith("top") ? -1 : 1) }), `${corner}: nothing of her shows at first`);
    const peeking = entering(0.35, corner, screen, island);
    const out = head(peeking);
    assert.ok(inside(out), `${corner}: her head is out`);
    assert.ok(corner.endsWith("left") ? out.x < screen.width / 3 : out.x > (2 * screen.width) / 3, `${corner}: on its side`);
    assert.ok(corner.startsWith("top") ? out.y < screen.height / 3 : out.y > (2 * screen.height) / 3, `${corner}: at its end`);
    assert.ok(!inside({ x: peeking.x, y: peeking.y }), `${corner}: her feet are still out of sight`);
    assert.ok(peeking.whole, "the whole screen is hers while she moves");
  }
});

test("as the island is pulled she hangs from its edge with her arms up, upright, wherever the edge has got to", () => {
  for (const corner of CORNERS) {
    for (const bottom of [38, 120, 236]) {
      const at = entering(PULL_AT + 0.2, corner, screen, { x: 756, bottom });
      const hands = along(at, screen.reach);
      assert.ok(near(hands.x, 756, 2) && near(hands.y, bottom, 2), `${corner}: hands on the edge at ${bottom}`);
      assert.ok(Math.abs(at.tilt) < 0.15 && at.arms === 1, `${corner}: hanging by her hands`);
    }
  }
});

test("she ends where she rests, standing, arms down, framed alone again", () => {
  for (const corner of CORNERS) {
    const at = entering(ENTERED, corner, screen, { x: 756, bottom: 236 });
    assert.deepEqual({ x: at.x, y: at.y, tilt: at.tilt, arms: at.arms, whole: at.whole }, { ...screen.rest, tilt: 0, arms: 0, whole: false });
  }
});

test("every step of the way follows on from the last, with no jump between one moment and the next", () => {
  for (const corner of CORNERS) {
    let was = entering(0, corner, screen, island);
    for (let t = 1 / 120; t <= ENTERED; t += 1 / 120) {
      const bottom = t < PULL_AT ? 38 : Math.min(236, 38 + (t - PULL_AT) * 600);
      const at = entering(t, corner, screen, { x: 756, bottom });
      assert.ok(Math.hypot(at.x - was.x, at.y - was.y) < 45, `${corner} at ${t.toFixed(3)}: moved ${Math.hypot(at.x - was.x, at.y - was.y).toFixed(1)}`);
      assert.ok(Math.abs(at.tilt - was.tilt) < 0.2, `${corner} at ${t.toFixed(3)}: turned ${(at.tilt - was.tilt).toFixed(2)}`);
      was = at;
    }
  }
});

test("leaving, she jumps off the nearer side of the screen and is gone", () => {
  const resting = entering(ENTERED, "bottom-left", screen, island);
  const gone = leaving(GONE, resting, screen);
  assert.equal(gone, null);
  const away = leaving(GONE - 0.001, resting, screen);
  assert.ok(away && away.x > screen.width && !inside(head(away)), "off the right, where she rests");
  const early = entering(0.35, "top-left", screen, island);
  const fromLeft = leaving(GONE - 0.001, early, screen);
  assert.ok(fromLeft && fromLeft.x < 0, "off the left, from a peek at the left");
  const start = leaving(0, resting, screen);
  assert.ok(start && near(start.x, resting.x) && near(start.y, resting.y) && start.whole, "starting from where she was");
});
