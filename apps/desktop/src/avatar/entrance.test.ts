import assert from "node:assert/strict";
import { test } from "node:test";
import type { Body } from "./body.ts";
import { CORNERS, cornerOf, entering, entranceLength, PULL_AT, resting, type Corner, type Placement, type Screen } from "./entrance.ts";

const screen: Screen = { width: 1512, height: 982, rest: { x: 1290, y: 905 }, tall: 380, hand: { x: 42, y: 420 } };
const island = { x: 756, bottom: 38 };
const STEP = 1 / 120;

/// Along her body from her feet, so far toward her left and so far up her.
const at = (place: Placement, side: number, up: number) => ({
  x: place.x + side * Math.cos(place.tilt) + up * Math.sin(place.tilt),
  y: place.y + side * Math.sin(place.tilt) - up * Math.cos(place.tilt),
});
const head = (place: Placement) => at(place, 0, screen.tall);
const middle = (place: Placement) => at(place, 0, screen.tall / 2);
const inside = (point: { x: number; y: number }) => point.x > 0 && point.x < screen.width && point.y > 0 && point.y < screen.height;
const near = (a: number, b: number, within = 1) => Math.abs(a - b) <= within;
const fromLeft = (corner: Corner) => corner.endsWith("left");
const numbers = (body: Body) => [body.crouch, body.tuck, body.kick, body.trail, body.bow, ...Object.values(body.left), ...Object.values(body.right)];
/// The island opens as she hangs from it, its edge coming down with her.
const edgeAt = (t: number) => ({ x: 756, bottom: t < PULL_AT ? 38 : Math.min(236, 38 + (t - PULL_AT) * 600) });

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
    assert.ok(fromLeft(corner) ? out.x < screen.width / 3 : out.x > (2 * screen.width) / 3, `${corner}: on its side`);
    assert.ok(corner.startsWith("top") ? out.y < screen.height / 3 : out.y > (2 * screen.height) / 3, `${corner}: at its end`);
    assert.ok(!inside({ x: peeking.x, y: peeking.y }), `${corner}: her feet are still out of sight`);
    assert.ok(peeking.whole && !peeking.standing, "the whole screen is hers while she moves");
  }
});

test("she leaps for the island, turning the way she goes, legs drawn up and her leading hand reaching", () => {
  for (const corner of CORNERS) {
    const mid = entering(PULL_AT - 0.25, corner, screen, island);
    const leading = fromLeft(corner) ? mid.body.left : mid.body.right;
    assert.ok(Math.sign(mid.turn) === (fromLeft(corner) ? 1 : -1) && Math.abs(mid.turn) > 0.3, `${corner}: facing the way she goes`);
    assert.ok(mid.body.tuck > 0.3, `${corner}: knees up in the air`);
    assert.ok(leading.raise > 0.5, `${corner}: reaching up`);
  }
});

test("out of a top corner she drops rather than jumps, never going up out of sight", () => {
  for (const corner of ["top-left", "top-right"] as const) {
    let was = middle(entering(0.6, corner, screen, island));
    for (let t = 0.6 + STEP; t < PULL_AT; t += STEP) {
      const now = middle(entering(t, corner, screen, island));
      assert.ok(now.y >= was.y - 1e-6, `${corner} at ${t.toFixed(3)}: rose ${(was.y - now.y).toFixed(1)}`);
      was = now;
    }
  }
});

test("she catches the edge with one hand and hangs by it, wherever the edge has got to", () => {
  for (const corner of CORNERS) {
    for (const bottom of [38, 120, 236]) {
      for (const after of [0, 0.2, 0.5]) {
        const place = entering(PULL_AT + after, corner, screen, { x: 756, bottom });
        const side = fromLeft(corner) ? screen.hand.x : -screen.hand.x;
        const hand = at(place, side, screen.hand.y);
        assert.ok(near(hand.x, 756, 1) && near(hand.y, bottom, 1), `${corner} ${after}s: hand on the edge at ${bottom}`);
        const [holding, free] = fromLeft(corner) ? [place.body.left, place.body.right] : [place.body.right, place.body.left];
        assert.ok(holding.raise === 1 && free.raise < 0.5, `${corner}: by one hand`);
        assert.ok(place.turn === 0, `${corner}: facing out as she hangs`);
      }
    }
  }
});

test("she dangles, swinging, and lets go swinging toward where she rests", () => {
  for (const corner of CORNERS) {
    const length = entranceLength(corner, screen, island);
    const release = length - 0.6 - 0.6;
    const tilts: number[] = [];
    for (let t = PULL_AT; t < release; t += 0.05) tilts.push(entering(t, corner, screen, island).tilt);
    assert.ok(Math.max(...tilts) - Math.min(...tilts) > 0.3, `${corner}: swinging`);
    assert.ok(release - PULL_AT >= 0.6, `${corner}: dangling a while`);
    const before = middle(entering(release - 0.02, corner, screen, island));
    const after = middle(entering(release + 0.02, corner, screen, island));
    assert.ok(before.x < after.x, `${corner}: swinging and flying toward where she rests`);
  }
});

test("she lands on her feet with her knees giving, then stands where she rests, framed alone again", () => {
  for (const corner of CORNERS) {
    const length = entranceLength(corner, screen, { x: 756, bottom: 236 });
    const landed = entering(length - 0.6 + 0.12, corner, screen, { x: 756, bottom: 236 });
    assert.ok(landed.standing && near(landed.x, screen.rest.x) && near(landed.y, screen.rest.y), `${corner}: on her feet where she rests`);
    assert.ok(landed.body.crouch > 0.8, `${corner}: knees bent`);
    assert.deepEqual(entering(length, corner, screen, { x: 756, bottom: 236 }), resting(screen));
  }
});

test("every step of the way follows on from the last, her body included, with no jump between one moment and the next", () => {
  for (const corner of CORNERS) {
    let was = entering(0, corner, screen, edgeAt(0));
    const length = entranceLength(corner, screen, island);
    for (let t = STEP; t <= length + STEP; t += STEP) {
      const now = entering(t, corner, screen, edgeAt(t));
      const when = `${corner} at ${t.toFixed(3)}`;
      assert.ok(Math.hypot(now.x - was.x, now.y - was.y) < 45, `${when}: moved ${Math.hypot(now.x - was.x, now.y - was.y).toFixed(1)}`);
      assert.ok(Math.abs(now.tilt - was.tilt) < 0.2 && Math.abs(now.turn - was.turn) < 0.1, `${when}: turned`);
      const moved = numbers(now.body).map((value, k) => Math.abs(value - (numbers(was.body)[k] ?? 0)));
      assert.ok(Math.max(...moved) < 0.15, `${when}: body moved ${Math.max(...moved).toFixed(2)}`);
      was = now;
    }
  }
});
