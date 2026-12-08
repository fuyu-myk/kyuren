import assert from "node:assert/strict";
import { test } from "node:test";
import { CORNERS, cornerOf, entering, entranceLength, PULL_AT, resting, type Corner, type Placement, type Screen } from "./entrance.ts";
import { GRAVITY, HIPS, smooth } from "./flight.ts";
import { GESTURES, gesturing } from "./gesture.ts";
import { fallLength, hangLength } from "./hang.ts";
import { EARLY, LAND, OUT } from "./landing.ts";
import { LEAP, pathOf } from "./path.ts";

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
/// Every number she is held by, whatever part of her it moves.
const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);
/// Her hips, which a full crouch lowers by about this share of her height.
const SUNK = 0.21;
const hips = (place: Placement) => at(place, 0, (HIPS - SUNK * place.body.crouch) * screen.tall);
const range = (from: number, to: number, step: number) => Array.from({ length: Math.max(0, Math.ceil((to - from) / step)) }, (_, k) => from + k * step);
/// The island opens as she hangs from it, its edge coming down with her.
const edgeAt = (t: number) => ({ x: 756, bottom: 38 + 198 * smooth(0, 0.5, t - PULL_AT) });

/// Screens she rests on far from the island, so near it that her swing would carry her past, and
/// on the other side of it; and the island's edge as it peeks and further down.
const SCREENS: Screen[] = [screen, { ...screen, rest: { x: 900, y: 905 } }, { ...screen, rest: { x: 756, y: 905 } }, { ...screen, rest: { x: 300, y: 905 } }];
const EDGES = [island, { x: 756, bottom: 100 }];

/// Each moment one part of her coming gives way to the next: springing out, catching hold, letting
/// go, touching down, standing to wave, and coming to rest.
function handoffs(corner: Corner, on: Screen, edge = island): number[] {
  const path = pathOf(corner, on, edge);
  const let_go = PULL_AT + hangLength(path, on, edge);
  const down = let_go + fallLength(path, on, edge);
  return [PULL_AT - LEAP, PULL_AT, let_go, down, down + LAND, entranceLength(corner, on, edge)];
}

/// The moment she lets go of the island, and the moment her feet first touch the ground after.
function released(corner: Corner): number {
  for (let t = PULL_AT; t < 10; t += STEP) if (!entering(t, corner, screen, island).holds) return t;
  throw new Error(`${corner}: she never let go`);
}
function touchdown(corner: Corner): number {
  for (let t = PULL_AT; t < 10; t += STEP) if (entering(t, corner, screen, island).standing) return t;
  throw new Error(`${corner}: she never landed`);
}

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
      for (const after of [0, 0.2, 0.5, 0.8]) {
        const place = entering(PULL_AT + after, corner, screen, { x: 756, bottom });
        assert.deepEqual(place.holds, { left: fromLeft(corner), at: { x: 756, y: bottom }, firm: 1 }, `${corner} ${after}s: her hand kept on the edge at ${bottom}`);
        const side = fromLeft(corner) ? screen.hand.x : -screen.hand.x;
        const hand = at(place, side, screen.hand.y);
        const give = after < 0.8 ? 0.1 * screen.tall : 1;
        assert.ok(near(hand.x, 756, give) && near(hand.y, bottom, give), `${corner} ${after}s: no further from it than her arm gives`);
        const [holding, free] = fromLeft(corner) ? [place.body.left, place.body.right] : [place.body.right, place.body.left];
        assert.ok(holding.raise === 1 && free.raise < 0.5, `${corner}: by one hand`);
        assert.ok(holding.grip === 1 && free.grip === 0, `${corner}: gripping it in her fist`);
        assert.ok(Math.abs(place.turn) <= 0.3, `${corner}: turned no further than a glance the way she swings`);
      }
    }
  }
});

test("she dangles, swinging, and lets go swinging toward where she rests", () => {
  for (const corner of CORNERS) {
    const release = released(corner);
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
    const flying = entering((released(corner) + land) / 2, corner, screen, island).body;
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
    assert.ok(Math.max(...range(PULL_AT, released(corner), 0.02).map((t) => face(t).laugh)) > 0.6, `${corner}: laughing as she swings`);
    assert.ok(face((released(corner) + land) / 2).open > 0.4, `${corner}: open-mouthed as she drops`);
    assert.ok(face(land + 0.3).smile > 0.6, `${corner}: smiling, down`);
  }
});

test("down, she waves with the hand nearer the middle of the screen, then rests at ease", () => {
  for (const corner of CORNERS) {
    const land = touchdown(corner);
    const length = entranceLength(corner, screen, island);
    const after = range(land + LAND, length, STEP).map((t) => entering(t, corner, screen, island));
    assert.ok(after.every((place) => place.standing && place.x === screen.rest.x && place.y === screen.rest.y), `${corner}: on her feet where she rests`);
    const hand = after.map((place) => place.body.right);
    assert.ok(Math.max(...hand.map((arm) => arm.bend)) > 1.2, `${corner}: her right forearm up, toward the middle`);
    assert.ok(Math.max(...hand.map((arm) => arm.raise)) < 0.3, `${corner}: her elbow kept low`);
    assert.ok(after.filter((place) => place.body.right.bend > 1.2).every((place) => place.body.left.bend < 0.1), `${corner}: the other arm at rest`);
    assert.ok(Math.max(...hand.map((arm) => arm.twist)) > 1, `${corner}: her forearm turned out, up by her face`);
    const up = hand.filter((arm) => arm.bend > 1.2).map((arm) => arm.wag);
    const turns = up.slice(2).filter((wag, k) => (wag - up[k + 1]!) * (up[k + 1]! - up[k]!) < 0).length;
    assert.ok(turns >= 3, `${corner}: her hand rocking to and fro at the wrist, ${turns} turns`);
    assert.ok(length - land < 4.2, `${corner}: not for long`);
  }
});

test("let go, her hips fly on as a thrown weight does, sideways at one speed and falling faster", () => {
  for (const corner of CORNERS) {
    const flown = range(released(corner), touchdown(corner) - STEP, STEP).map((t) => hips(entering(t, corner, screen, island)));
    assert.ok(flown.length > 30, `${corner}: in the air a while`);
    for (let k = 2; k < flown.length; k++) {
      const [a, b, c] = [flown[k - 2]!, flown[k - 1]!, flown[k]!];
      assert.ok(near(c.x - b.x, b.x - a.x, 1e-6) && c.x > b.x, `${corner}: toward where she rests at a steady speed`);
      assert.ok(near(c.y - 2 * b.y + a.y, GRAVITY * screen.tall * STEP * STEP, 1e-6), `${corner}: falling under her weight`);
    }
  }
});

test("she comes down a step short, her leading foot staying where it touched as the other comes in under her", () => {
  for (const corner of CORNERS) {
    const land = touchdown(corner);
    const steps = range(land, land + LAND, STEP).map((t) => entering(t, corner, screen, island));
    const leading = (place: Placement) => place.x + OUT * place.body.apart * screen.tall;
    assert.ok(steps[0]!.x < screen.rest.x - 0.08 * screen.tall && steps[0]!.body.apart > 1.5, `${corner}: short of where she rests, her feet wide`);
    for (const place of steps) assert.ok(place.standing && place.y === screen.rest.y && near(leading(place), screen.rest.x, 0.5), `${corner}: her leading foot planted`);
    const leans = steps.map((place) => place.tilt);
    assert.ok(leans[0]! < -0.1 && Math.max(...leans) > 0.1, `${corner}: leaning back as she touches, then carried on over her leading foot`);
    const stood = entering(land + LAND, corner, screen, island);
    const begun = gesturing("wave", EARLY, screen);
    assert.ok(stood.x === screen.rest.x && stood.tilt === 0 && begun.tilt === 0 && stood.body.apart === 0, `${corner}: come to where she rests, upright`);
  }
});

test("she lands on her feet with her knees giving, then stands where she rests, framed alone again", () => {
  const open = { x: 756, bottom: 236 };
  for (const corner of CORNERS) {
    const path = pathOf(corner, screen, open);
    const down = PULL_AT + hangLength(path, screen, open) + fallLength(path, screen, open);
    const landed = entering(down + 0.12, corner, screen, open);
    assert.ok(landed.standing && near(landed.x, screen.rest.x, 0.2 * screen.tall) && landed.y === screen.rest.y, `${corner}: on her feet a step from where she rests`);
    assert.ok(landed.body.crouch > 0.7, `${corner}: knees bent ${landed.body.crouch.toFixed(2)}`);
    assert.deepEqual(entering(entranceLength(corner, screen, open), corner, screen, open), resting(screen));
  }
});

test("she is already catching her balance as she straightens from landing, and she is at rest some seconds after the island opens", () => {
  const open = { x: 756, bottom: 236 };
  for (const corner of CORNERS) {
    const path = pathOf(corner, screen, open);
    const down = PULL_AT + hangLength(path, screen, open) + fallLength(path, screen, open);
    const rising = entering(down + LAND - 0.1, corner, screen, open);
    assert.ok(rising.tilt !== 0 && rising.body.right.flex < -0.15 && rising.body.left.flex < -0.15, `${corner}: her hands out to steady her as she rises`);
    const length = entranceLength(corner, screen, open);
    assert.ok(length <= (fromLeft(corner) ? 7 : 6.4), `${corner}: at rest after ${length.toFixed(2)} seconds`);
  }
});

test("every step of the way follows on from the last, her body included, with no jump between one moment and the next", () => {
  for (const [on, gesture] of [...SCREENS.map((one) => [one, "wave"] as const), ...GESTURES.map((one) => [screen, one] as const)]) {
    for (const corner of CORNERS) {
      let was = entering(0, corner, on, edgeAt(0), gesture);
      const length = entranceLength(corner, on, island, gesture);
      for (let t = STEP; t <= length + STEP; t += STEP) {
        const now = entering(t, corner, on, edgeAt(t), gesture);
        const when = `${corner}, resting at ${on.rest.x}, to ${gesture}, at ${t.toFixed(3)}`;
        assert.ok(Math.hypot(now.x - was.x, now.y - was.y) < 45, `${when}: moved ${Math.hypot(now.x - was.x, now.y - was.y).toFixed(1)}`);
        assert.ok(Math.abs(now.tilt - was.tilt) < 0.2 && Math.abs(now.turn - was.turn) < 0.05, `${when}: turned`);
        const [before, after] = [numbers([was.body, was.face]), numbers([now.body, now.face])];
        const moved = after.map((value, k) => Math.abs(value - (before[k] ?? 0)));
        assert.ok(Math.max(...moved) < 0.15, `${when}: body or face moved ${Math.max(...moved).toFixed(2)}`);
        was = now;
      }
    }
  }
});

test("where one part of her coming gives way to the next, a moment before is the same as a moment after", () => {
  const MOMENT = 1e-6;
  for (const [on, edge] of SCREENS.flatMap((one) => [...EDGES, { x: 756, bottom: 236 }].map((under) => [one, under] as const))) {
    for (const corner of CORNERS) {
      for (const at of handoffs(corner, on, edge)) {
        const [was, now] = [entering(at - MOMENT, corner, on, edge), entering(at + MOMENT, corner, on, edge)];
        const when = `${corner}, resting at ${on.rest.x}, the edge at ${edge.bottom}, at ${at.toFixed(3)}`;
        assert.ok(near(was.x, now.x, 0.05) && near(was.y, now.y, 0.05), `${when}: her feet at ${was.x.toFixed(2)}, ${was.y.toFixed(2)} then ${now.x.toFixed(2)}, ${now.y.toFixed(2)}`);
        assert.ok(near(was.tilt, now.tilt, 1e-3) && near(was.turn, now.turn, 1e-3), `${when}: leaning ${was.tilt.toFixed(4)} then ${now.tilt.toFixed(4)}, turned ${was.turn.toFixed(4)} then ${now.turn.toFixed(4)}`);
        const [before, after] = [numbers([was.body, was.face]), numbers([now.body, now.face])];
        const moved = Math.max(...after.map((value, k) => Math.abs(value - (before[k] ?? 0))));
        assert.ok(moved < 2e-3, `${when}: body or face moved ${moved.toFixed(4)}`);
      }
    }
  }
});

test("catching hold and letting go, all of her goes on turning over as fast as she was, so only her hand stops", () => {
  const MOMENT = 1e-4;
  for (const corner of CORNERS) {
    const [, caught, let_go] = handoffs(corner, screen);
    for (const at of [caught!, let_go!]) {
      const lean = (t: number) => entering(t, corner, screen, island).tilt;
      const [before, after] = [(lean(at - MOMENT) - lean(at - 2 * MOMENT)) / MOMENT, (lean(at + 2 * MOMENT) - lean(at + MOMENT)) / MOMENT];
      assert.ok(Math.abs(before) > 1, `${corner} at ${at.toFixed(3)}: she is turning over, at ${before.toFixed(2)}`);
      assert.ok(near(before, after, 0.1), `${corner} at ${at.toFixed(3)}: turning at ${before.toFixed(2)} then ${after.toFixed(2)}`);
    }
  }
});

test("catching hold and letting go, her hips go on as fast as they were going, wherever she rests and however far down the edge is", () => {
  const MOMENT = 1e-5;
  for (const edge of EDGES) {
    for (const on of SCREENS) {
      for (const corner of CORNERS) {
        const [, caught, let_go] = handoffs(corner, on, edge);
        for (const at of [caught!, let_go!]) {
          const going = (t: number) => {
            const [was, now] = [hips(entering(t, corner, on, edge)), hips(entering(t + MOMENT, corner, on, edge))];
            return { x: (now.x - was.x) / MOMENT / on.tall, y: (now.y - was.y) / MOMENT / on.tall };
          };
          const [before, after] = [going(at - 2 * MOMENT), going(at + MOMENT)];
          const when = `${corner}, resting at ${on.rest.x}, the edge at ${edge.bottom}, at ${at.toFixed(3)}`;
          assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 0.1, `${when}: going ${before.x.toFixed(2)}, ${before.y.toFixed(2)} then ${after.x.toFixed(2)}, ${after.y.toFixed(2)}`);
        }
      }
    }
  }
});

test("springing out of the corner and letting go of the island, she goes on turning to face as fast as she was", () => {
  const MOMENT = 1e-5;
  for (const on of SCREENS) {
    for (const corner of CORNERS) {
      const [sprung, , let_go] = handoffs(corner, on);
      for (const at of [sprung!, let_go!]) {
        const facing = (t: number) => entering(t, corner, on, island).turn;
        const [before, after] = [(facing(at - MOMENT) - facing(at - 2 * MOMENT)) / MOMENT, (facing(at + 2 * MOMENT) - facing(at + MOMENT)) / MOMENT];
        assert.ok(near(before, after, 0.2), `${corner}, resting at ${on.rest.x}, at ${at.toFixed(3)}: turning to face at ${before.toFixed(2)} then ${after.toFixed(2)}`);
      }
    }
  }
});

test("on a screen or figure with nothing to measure she is simply there, rather than never arriving", () => {
  for (const odd of [{ ...screen, tall: 0 }, { ...screen, width: 0, tall: 0, rest: { x: 0, y: 0 } }, { ...screen, tall: Number.NaN }]) {
    for (const corner of CORNERS) {
      assert.equal(entranceLength(corner, odd, island), 0);
      assert.deepEqual(entering(0.5, corner, odd, island), resting(odd));
    }
  }
});

test("her weight is never stopped or started in a moment: springing, caught, let go and landed, her hips go on as fast as they came", () => {
  const FINE = 1 / 240;
  for (const on of SCREENS) {
    for (const corner of CORNERS) {
      const seen = range(0, entranceLength(corner, on, island), FINE).map((t) => ({ t, hips: hips(entering(t, corner, on, edgeAt(t))) }));
      const speeds = seen.slice(1).map((now, k) => ({ t: now.t, x: (now.hips.x - seen[k]!.hips.x) / FINE / on.tall, y: (now.hips.y - seen[k]!.hips.y) / FINE / on.tall }));
      for (const [k, now] of speeds.entries()) {
        const was = speeds[k - 1] ?? now;
        const jolt = Math.hypot(now.x - was.x, now.y - was.y);
        assert.ok(jolt < 0.6, `${corner}, resting at ${on.rest.x}, at ${now.t.toFixed(3)}: her hips changed speed by ${jolt.toFixed(2)} of her heights a second`);
      }
    }
  }
});

test("as her feet touch, her hips go on down and across as fast as they came, her knees giving no deeper than they can", () => {
  const MOMENT = 1e-4;
  const high: Screen = { ...screen, height: 2000, rest: { x: 1290, y: 1900 } };
  for (const on of [...SCREENS, high]) {
    for (const corner of CORNERS) {
      const [, , , down] = handoffs(corner, on);
      const going = (t: number) => {
        const [was, now] = [hips(entering(t, corner, on, island)), hips(entering(t + MOMENT, corner, on, island))];
        return { x: (now.x - was.x) / MOMENT / on.tall, y: (now.y - was.y) / MOMENT / on.tall };
      };
      const [before, after] = [going(down! - 2 * MOMENT), going(down! + MOMENT)];
      const when = `${corner}, resting at ${on.rest.x}, ${on.rest.y}`;
      assert.ok(before.y > 3, `${when}: she comes down at ${before.y.toFixed(2)} of her heights a second`);
      assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 0.1, `${when}: going ${before.x.toFixed(2)}, ${before.y.toFixed(2)} then ${after.x.toFixed(2)}, ${after.y.toFixed(2)}`);
      const deepest = Math.max(...range(down!, down! + LAND, STEP).map((t) => entering(t, corner, on, island).body.crouch));
      assert.ok(deepest > 0.5 && deepest < 1.21, `${when}: her knees give ${deepest.toFixed(2)}`);
    }
  }
});

test("resting so near the island that her swing would carry her past, she still comes down where she rests", () => {
  for (const on of SCREENS) {
    for (const corner of CORNERS) {
      const [, , , down] = handoffs(corner, on);
      const touching = entering(down! + 1e-6, corner, on, island);
      const toward = Math.sign(on.rest.x - island.x) || (fromLeft(corner) ? 1 : -1);
      assert.ok(touching.standing && touching.y === on.rest.y && near(touching.x + toward * OUT * touching.body.apart * on.tall, on.rest.x, 0.5), `${corner}, resting at ${on.rest.x}: down at ${touching.x.toFixed(1)}`);
    }
  }
});
