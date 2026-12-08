import assert from "node:assert/strict";
import { test } from "node:test";
import { entering, PULL_AT, resting, type Placement, type Screen } from "./entrance.ts";
import { leaving } from "./leaving.ts";

const screen: Screen = { width: 1512, height: 982, rest: { x: 1290, y: 905 }, tall: 380, hand: { x: 42, y: 420 } };
const island = { x: 756, bottom: 236 };
const STEP = 1 / 120;

const middle = (place: Placement) => ({ x: place.x + (Math.sin(place.tilt) * screen.tall) / 2, y: place.y - (Math.cos(place.tilt) * screen.tall) / 2 });
const numbers = ({ body, face }: Placement) => [body.crouch, body.tuck, body.kick, body.trail, body.apart, body.bow, ...Object.values(body.left), ...Object.values(body.right), ...Object.values(face)];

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
  assert.ok(crouched.body.crouch > 0.4 && crouched.body.left.swing < -0.5, "knees bent, arms back");
  assert.ok(crouched.turn > 0.4, "turned toward the side she will jump off");
});

test("she jumps up and off the nearer side, arms thrown up, and is out of sight before she is gone", () => {
  const steps = flight(resting(screen));
  const start = middle(steps[0]!);
  const highest = Math.min(...steps.map((place) => middle(place).y));
  assert.ok(start.y - highest > 0.5 * screen.tall, `she rises ${(start.y - highest).toFixed(0)} above where she stood`);
  const air = steps[Math.round(0.55 / STEP)]!;
  assert.ok(!air.standing && air.body.left.swing > 1.5 && air.body.tuck > 0.4, "in the air, arms up, knees drawn up");
  const last = middle(steps[steps.length - 1]!);
  assert.ok(last.x - 0.6 * screen.tall > screen.width, "off the right, the side she rests on");
  assert.ok(steps.length * STEP < 1.2, "gone within a second or so");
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
      const moved = numbers(now).map((value, k) => Math.abs(value - (numbers(was)[k] ?? 0)));
      assert.ok(Math.max(...moved) < 0.15, `body or face moved ${Math.max(...moved).toFixed(2)}`);
      was = now;
    }
  }
});
