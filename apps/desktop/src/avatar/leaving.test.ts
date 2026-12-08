import assert from "node:assert/strict";
import { test } from "node:test";
import { entering, PULL_AT, resting, type Placement, type Screen } from "./entrance.ts";
import { HIPS } from "./flight.ts";
import { leaving } from "./leaving.ts";

const screen: Screen = { width: 1512, height: 982, rest: { x: 1290, y: 905 }, tall: 380, hand: { x: 42, y: 420 } };
const island = { x: 756, bottom: 236 };
const STEP = 1 / 120;

const middle = (place: Placement) => ({ x: place.x + (Math.sin(place.tilt) * screen.tall) / 2, y: place.y - (Math.cos(place.tilt) * screen.tall) / 2 });
const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);
/// Her hips, which a full crouch lowers by about this share of her height.
const SUNK = 0.21;
const hips = (place: Placement) => {
  const up = (HIPS - SUNK * place.body.crouch) * screen.tall;
  return { x: place.x + Math.sin(place.tilt) * up, y: place.y - Math.cos(place.tilt) * up };
};

/// Every moment of her going, until she is gone.
function flight(from: Placement): Placement[] {
  const seen: Placement[] = [];
  for (let t = 0; t < 3; t += STEP) {
    const place = leaving(t, from, screen);
    if (!place) return seen;
    seen.push(place);
  }
  throw new Error("she never went");
}

test("standing, she crouches with her arms back before she jumps, her feet where they were", () => {
  const steps = flight(resting(screen));
  const crouched = steps[Math.round(0.22 / STEP)];
  assert.ok(crouched && crouched.standing && crouched.x === screen.rest.x && crouched.y === screen.rest.y, "still on her feet");
  assert.ok(crouched.body.crouch > 0.4 && crouched.body.left.swing < -0.4 && crouched.body.right.swing < -0.5, "knees bent, arms back");
  const glance = steps[Math.round(0.06 / STEP)]!;
  assert.ok(glance.body.eyes.turn > 0.05 && glance.body.eyes.turn > glance.body.head.turn && glance.turn < 0.1, "her eyes go the way she will before her head or body turn");
  assert.ok(crouched.turn > 0.4, "turned toward the side she will jump off");
});

test("she jumps up and off the nearer side, arms thrown up, and is out of sight before she is gone", () => {
  const steps = flight(resting(screen));
  const start = middle(steps[0]!);
  const highest = Math.min(...steps.map((place) => middle(place).y));
  assert.ok(start.y - highest > 0.5 * screen.tall, `she rises ${(start.y - highest).toFixed(0)} above where she stood`);
  const air = steps[Math.round(0.7 / STEP)]!;
  assert.ok(!air.standing && air.body.left.swing > 1.5 && air.body.tuck > 0.4, "in the air, arms up, knees drawn up");
  const last = middle(steps[steps.length - 1]!);
  assert.ok(last.x - 0.6 * screen.tall > screen.width, "off the right, the side she rests on");
  assert.ok(steps.length * STEP < 1.3, "gone within a second or so");
});

test("she pushes off with her feet still on the ground, her legs straightening onto her toes, her arms thrown forward before she leaves it", () => {
  const steps = flight(resting(screen));
  const off = steps.findIndex((place) => !place.standing);
  const deepest = steps.findIndex((place) => place.body.crouch === Math.max(...steps.map((one) => one.body.crouch)));
  const push = steps.slice(deepest, off);
  assert.ok(push.length >= 6, `pushing for ${push.length} steps`);
  assert.ok(push.every((place) => place.x === screen.rest.x && place.y === screen.rest.y), "her feet where they stood");
  assert.ok(push.every((place, k) => k === 0 || (place.body.crouch <= push[k - 1]!.body.crouch && place.body.toes >= push[k - 1]!.body.toes)), "her legs straightening, her heels coming up");
  const last = push[push.length - 1]!;
  assert.ok(last.body.crouch < 0.2 && last.body.toes > 0.8, "nearly straight and on her toes as she goes");
  assert.ok(steps[off]!.body.left.swing > 0 && steps[off]!.body.right.swing > 0, "her arms already forward of her");
  assert.ok(steps[off]!.body.toes === 1 && steps[off]!.body.crouch === 0, "her toes pointed behind her as her feet leave");
});

test("her legs give her the speed she leaves the ground with, so she is not snatched up from standing", () => {
  const FINE = 1 / 240;
  const seen: Array<{ x: number; y: number }> = [];
  for (let t = 0; t < 3; t += FINE) {
    const place = leaving(t, resting(screen), screen);
    if (!place) break;
    seen.push(hips(place));
  }
  const speeds = seen.slice(1).map((now, k) => ({ x: (now.x - seen[k]!.x) / FINE / screen.tall, y: (now.y - seen[k]!.y) / FINE / screen.tall }));
  assert.ok(Math.min(...speeds.map((speed) => speed.y)) < -3, "she does leave it fast");
  for (const [k, now] of speeds.entries()) {
    const was = speeds[k - 1] ?? now;
    const jolt = Math.hypot(now.x - was.x, now.y - was.y);
    assert.ok(jolt < 0.6, `at ${(k * FINE).toFixed(3)}: her hips changed speed by ${jolt.toFixed(2)} of her heights a second`);
  }
});

test("as her feet leave the ground her hips go on up and across as fast as her legs had them going, off either side", () => {
  const MOMENT = 1e-5;
  for (const on of [screen, { ...screen, rest: { x: 300, y: 905 } }]) {
    const from = resting(on);
    let [standing, flying] = [0, 1];
    while (flying - standing > 1e-9) {
      const mid = (standing + flying) / 2;
      if (leaving(mid, from, on)!.standing) standing = mid;
      else flying = mid;
    }
    const going = (t: number) => {
      const [was, now] = [hips(leaving(t, from, on)!), hips(leaving(t + MOMENT, from, on)!)];
      return { x: (now.x - was.x) / MOMENT / on.tall, y: (now.y - was.y) / MOMENT / on.tall };
    };
    const [before, after] = [going(standing - 2 * MOMENT), going(flying + MOMENT)];
    const side = on.rest.x > on.width / 2 ? 1 : -1;
    assert.ok(after.y < -3 && side * after.x > 1, `resting at ${on.rest.x}: she leaves at ${after.x.toFixed(2)}, ${after.y.toFixed(2)}`);
    assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 0.1, `resting at ${on.rest.x}: going ${before.x.toFixed(2)}, ${before.y.toFixed(2)} then ${after.x.toFixed(2)}, ${after.y.toFixed(2)}`);
  }
});

test("caught mid-entrance, she jumps at once from where she is, off the nearer side", () => {
  const peeking = entering(0.35, "top-left", screen, island);
  const steps = flight(peeking);
  assert.ok(!steps[1]!.standing && steps[1]!.body.crouch < 0.1, "no crouch in mid-air");
  assert.ok(middle(steps[steps.length - 1]!).x + 0.6 * screen.tall < 0, "off the left, from a peek at the left");
  const hanging = entering(PULL_AT + 0.3, "bottom-right", screen, island);
  assert.ok(flight(hanging).length > 0, "letting go of the island");
});

test("she jumps off with a wink, her legs scissoring, whether standing or caught mid-entrance", () => {
  for (const from of [resting(screen), entering(PULL_AT + 0.3, "bottom-left", screen, island)]) {
    const air = flight(from).filter((place) => !place.standing);
    assert.ok(Math.max(...air.map((place) => place.face.wink)) > 0.8, "winking");
    const kicks = air.map((place) => place.body.kick);
    assert.ok(Math.max(...kicks) - Math.min(...kicks) > 0.5, "legs scissoring");
  }
});

test("on a screen or figure with nothing to measure she is still gone, rather than never", () => {
  for (const odd of [{ ...screen, tall: 0 }, { ...screen, width: 0, tall: 0, rest: { x: 0, y: 0 } }]) {
    const ends = Array.from({ length: 360 }, (_, step) => leaving(step * STEP, resting(odd), odd)).some((place) => place === null);
    assert.ok(ends, `gone on a ${odd.width} wide screen`);
  }
});

test("every step of her going follows on from the last and from where she was", () => {
  for (const from of [resting(screen), entering(PULL_AT + 0.3, "bottom-left", screen, island), entering(0.4, "bottom-right", screen, island)]) {
    let was = from;
    for (const now of flight(from)) {
      assert.ok(Math.hypot(now.x - was.x, now.y - was.y) < 45, `moved ${Math.hypot(now.x - was.x, now.y - was.y).toFixed(1)}`);
      assert.ok(Math.abs(now.tilt - was.tilt) < 0.2 && Math.abs(now.turn - was.turn) < 0.1, "turned");
      const before = numbers([was.body, was.face]);
      const moved = numbers([now.body, now.face]).map((value, k) => Math.abs(value - (before[k] ?? 0)));
      assert.ok(Math.max(...moved) < 0.15, `body or face moved ${Math.max(...moved).toFixed(2)}`);
      was = now;
    }
  }
});
