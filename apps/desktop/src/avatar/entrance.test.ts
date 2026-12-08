import assert from "node:assert/strict";
import { test } from "node:test";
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
const numbers = ({ body, face }: Placement) => [body.crouch, body.tuck, body.kick, body.trail, body.apart, body.bow, ...Object.values(body.left), ...Object.values(body.right), ...Object.values(face)];
const range = (from: number, to: number, step: number) => Array.from({ length: Math.max(0, Math.ceil((to - from) / step)) }, (_, k) => from + k * step);
/// The island opens as she hangs from it, its edge coming down with her.
const edgeAt = (t: number) => ({ x: 756, bottom: t < PULL_AT ? 38 : Math.min(236, 38 + (t - PULL_AT) * 600) });

/// The moment her feet first touch the ground where she rests, a little after she lets go.
function touchdown(corner: Corner): number {
  for (let t = PULL_AT; t < 10; t += STEP) if (entering(t, corner, screen, island).standing) return t;
  throw new Error(`${corner}: she never landed`);
}
const DROP = 0.6;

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
    assert.ok(leading.raise > 0.5 && leading.grip < 0.2, `${corner}: reaching up, her hand open`);
    assert.ok(Math.sign(mid.body.trail) === (fromLeft(corner) ? -1 : 1) && mid.body.apart > 0.1, `${corner}: legs parted, trailing behind`);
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
        assert.ok(holding.grip === 1 && free.grip === 0, `${corner}: gripping it in her fist`);
        assert.ok(place.turn === 0, `${corner}: facing out as she hangs`);
      }
    }
  }
});

test("she dangles, swinging, and lets go swinging toward where she rests", () => {
  for (const corner of CORNERS) {
    const release = touchdown(corner) - DROP;
    const tilts: number[] = [];
    for (let t = PULL_AT; t < release; t += 0.05) tilts.push(entering(t, corner, screen, island).tilt);
    assert.ok(Math.max(...tilts) - Math.min(...tilts) > 0.3, `${corner}: swinging`);
    assert.ok(release - PULL_AT >= 0.6, `${corner}: dangling a while`);
    const before = middle(entering(release - 0.02, corner, screen, island));
    const after = middle(entering(release + 0.02, corner, screen, island));
    assert.ok(before.x < after.x, `${corner}: swinging and flying toward where she rests`);
    const swings = range(PULL_AT, release, 0.02).map((t) => entering(t, corner, screen, island).body).map((body) => (fromLeft(corner) ? body.right : body.left).swing);
    assert.ok(Math.max(...swings) - Math.min(...swings) > 0.5, `${corner}: her free arm swinging`);
  }
});

test("flying down she spreads her arms and parts her legs, and lands with her feet apart", () => {
  for (const corner of CORNERS) {
    const land = touchdown(corner);
    const flying = entering(land - DROP / 2, corner, screen, island).body;
    assert.ok(flying.left.grip < 0.1 && flying.right.grip < 0.1, `${corner}: her hand opened as she let go`);
    assert.ok(flying.left.raise > 0.3 && flying.right.raise > 0.3, `${corner}: arms out`);
    assert.ok(flying.apart > 0.15, `${corner}: legs parted`);
    assert.ok(entering(land + 0.12, corner, screen, island).body.apart > 0.1, `${corner}: feet apart as she lands`);
  }
});

test("her face follows what she does: curious peeking, set on the island, startled to catch it, laughing as she swings, open-mouthed dropping", () => {
  for (const corner of CORNERS) {
    const face = (t: number) => entering(t, corner, screen, edgeAt(t)).face;
    assert.ok(face(0.4).smile > 0.4, `${corner}: smiling as she peeks`);
    assert.ok(face(PULL_AT - 0.05).effort > 0.5, `${corner}: set on it as she reaches`);
    assert.ok(face(PULL_AT + 0.12).surprise > 0.6, `${corner}: startled as she catches`);
    const land = touchdown(corner);
    assert.ok(Math.max(...range(PULL_AT, land - DROP, 0.02).map((t) => face(t).laugh)) > 0.6, `${corner}: laughing as she swings`);
    assert.ok(face(land - DROP / 2).open > 0.4, `${corner}: open-mouthed as she drops`);
    assert.ok(face(land + 0.5).smile > 0.6, `${corner}: smiling, down`);
  }
});

test("down, she waves with the hand nearer the middle of the screen, then rests at ease", () => {
  for (const corner of CORNERS) {
    const land = touchdown(corner);
    const length = entranceLength(corner, screen, island);
    const after = range(land, length, STEP).map((t) => entering(t, corner, screen, island));
    assert.ok(after.every((place) => place.standing && place.x === screen.rest.x && place.y === screen.rest.y), `${corner}: on her feet where she rests`);
    const hand = after.map((place) => place.body.right);
    assert.ok(Math.max(...hand.map((arm) => arm.bend)) > 1.2, `${corner}: her right forearm up, toward the middle`);
    assert.ok(Math.max(...hand.map((arm) => arm.raise)) < 0.3, `${corner}: her elbow kept low`);
    assert.ok(after.filter((place) => place.body.right.bend > 1.2).every((place) => place.body.left.bend < 0.1), `${corner}: the other arm at rest`);
    assert.ok(Math.max(...hand.map((arm) => arm.twist)) > 1, `${corner}: her forearm turned out, up by her face`);
    const up = hand.filter((arm) => arm.bend > 1.2).map((arm) => arm.bend);
    const turns = up.slice(2).filter((bend, k) => (bend - up[k + 1]!) * (up[k + 1]! - up[k]!) < 0).length;
    assert.ok(turns >= 3, `${corner}: her hand rocking to and fro at the elbow, ${turns} turns`);
    assert.ok(length - land < 2.2, `${corner}: not for long`);
  }
});

test("she lands on her feet with her knees giving, then stands where she rests, framed alone again", () => {
  for (const corner of CORNERS) {
    const length = entranceLength(corner, screen, { x: 756, bottom: 236 });
    const landed = entering(touchdown(corner) + 0.12, corner, screen, { x: 756, bottom: 236 });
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
      const moved = numbers(now).map((value, k) => Math.abs(value - (numbers(was)[k] ?? 0)));
      assert.ok(Math.max(...moved) < 0.15, `${when}: body or face moved ${Math.max(...moved).toFixed(2)}`);
      was = now;
    }
  }
});
