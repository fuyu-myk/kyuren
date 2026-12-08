import assert from "node:assert/strict";
import { test } from "node:test";
import { entering, entranceLength, resting } from "./entrance.ts";
import { PLAIN } from "./face.ts";
import { BEAMING } from "./faces.ts";
import { GESTURES, gestureLength, gestureOf, gesturing, type Gesture } from "./gesture.ts";
import type { Placement, Screen } from "./placement.ts";
import { TOTTER } from "./totter.ts";

const right: Screen = { width: 1512, height: 982, rest: { x: 1290, y: 905 }, tall: 420, hand: { x: 46, y: 445 } };
const left: Screen = { ...right, rest: { x: 300, y: 905 } };
const island = { x: 756, bottom: 38 };
const STEP = 1 / 120;

const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);
const still = (value: unknown) => numbers(value).every((one) => Math.abs(one) < 1e-9);
/// The way to the middle of the screen from where she rests, 1 to the right, and her arm on that side.
const inward = (screen: Screen) => (screen.rest.x >= screen.width / 2 ? -1 : 1);
const nearer = (place: Placement, screen: Screen) => (inward(screen) > 0 ? place.body.left : place.body.right);
const further = (place: Placement, screen: Screen) => (inward(screen) > 0 ? place.body.right : place.body.left);
/// Her steps through what she does, and where she is a time into it, counted from when she has found her balance.
const own = (gesture: Gesture) => gestureLength(gesture) - TOTTER;
const through = (gesture: Gesture, screen: Screen) => Array.from({ length: Math.round(own(gesture) / STEP) + 1 }, (_, k) => gesturing(gesture, TOTTER + k * STEP, screen));
const at = (gesture: Gesture, w: number, screen: Screen) => gesturing(gesture, TOTTER + w, screen);
/// How many times something turns from going one way to going the other.
const turns = (values: number[]) => values.slice(2).filter((value, k) => (value - values[k + 1]!) * (values[k + 1]! - values[k]!) < -1e-12).length;

test("what she does once she is down is chosen by chance, and every chance lands on one", () => {
  const seen = new Set<Gesture>([0, 0.2, 0.4, 0.5, 0.7, 0.99, 1].map(gestureOf));
  assert.deepEqual([...seen].sort(), [...GESTURES].sort());
  assert.ok(GESTURES.includes(gestureOf(-0.1)) && GESTURES.includes(gestureOf(Number.NaN)));
});

test("each begins from how she lands and ends at rest, where she stands, every step following on from the last", () => {
  for (const screen of [right, left]) {
    for (const gesture of GESTURES) {
      const steps = Array.from({ length: Math.round(gestureLength(gesture) / STEP) + 1 }, (_, k) => gesturing(gesture, k * STEP, screen));
      const [first, last] = [steps[0]!, gesturing(gesture, gestureLength(gesture), screen)];
      assert.ok(still(first.body) && first.tilt === 0 && first.turn === 0, `${gesture}: she begins as she stands`);
      assert.deepEqual(first.face, BEAMING, `${gesture}: beaming as she lands`);
      assert.ok(still(last.body) && Math.abs(last.tilt) < 1e-9 && Math.abs(last.turn) < 1e-9, `${gesture}: she ends at rest`);
      assert.deepEqual(last.face, PLAIN, `${gesture}: her face at rest`);
      assert.deepEqual(gesturing(gesture, gestureLength(gesture) + 1, screen), last, `${gesture}: and stays so`);
      assert.deepEqual(gesturing(gesture, -0.3, screen), first, `${gesture}: nothing of it before it begins`);
      for (const [k, now] of steps.entries()) {
        const was = steps[k - 1] ?? now;
        assert.ok(now.standing && now.x === screen.rest.x && now.y === screen.rest.y && !now.holds, `${gesture}: on her feet where she rests`);
        const moved = Math.max(...numbers([now.body, now.face]).map((value, j) => Math.abs(value - numbers([was.body, was.face])[j]!)));
        assert.ok(moved < 0.15 && Math.abs(now.tilt - was.tilt) < 0.01 && Math.abs(now.turn - was.turn) < 0.02, `${gesture} at ${(k * STEP).toFixed(3)}: moved ${moved.toFixed(2)}`);
      }
    }
  }
});

/// How much of the most it comes to something is at a time, as each of her steps has it.
const share = (steps: Placement[], pick: (place: Placement) => number, w: number) => Math.abs(pick(steps[Math.round(w / STEP)]!)) / Math.max(...steps.map((place) => Math.abs(pick(place))));
const range = (values: number[]) => Math.max(...values) - Math.min(...values);
const between = (steps: Placement[], from: number, to: number) => steps.filter((_, k) => k * STEP >= from && k * STEP <= to);

test("first she finds her balance: a rock of her hips dying away, her hands out, a start, and then still", () => {
  for (const screen of [right, left]) {
    const steps = Array.from({ length: Math.round(TOTTER / STEP) + 1 }, (_, k) => gesturing("wave", k * STEP, screen));
    const shifts = steps.map((place) => inward(screen) * place.body.shift);
    assert.ok(Math.max(...shifts) > 0.15 && Math.min(...shifts) < -0.05, "rocked one way and back past the middle");
    assert.ok(Math.max(...shifts.slice(0, 30).map(Math.abs)) > 2 * Math.max(...shifts.slice(45).map(Math.abs)), "less each time");
    assert.ok(Math.min(...steps.map((place) => Math.min(place.body.left.flex, place.body.right.flex))) < -0.3, "her hands out like wings");
    assert.ok(Math.max(...steps.map((place) => place.face.surprise)) > 0.5, "with a start");
    const settled = steps.filter((_, k) => k * STEP > TOTTER - 0.2);
    assert.ok(settled.every((place) => still(place.body)) && settled.length > 20, "still for a moment before she goes on");
    assert.deepEqual(steps[steps.length - 1]!.face, BEAMING);
  }
});

test("she waves from the wrist, her forearm held up and still, leaning and bending forward from her waist, smiling", () => {
  for (const screen of [right, left]) {
    const way = inward(screen);
    const steps = through("wave", screen);
    const held = between(steps, 0.7, 1.5).map((place) => nearer(place, screen));
    assert.ok(held.every((arm) => arm.bend > 1.4 && arm.twist > 1 && arm.raise < 0.3), "her forearm up by her face, her elbow low");
    for (const part of ["raise", "swing", "bend", "twist", "grip", "shrug", "flex"] as const) assert.ok(range(held.map((arm) => arm[part])) < 1e-9, `her arm still but for her wrist: ${part}`);
    const wags = steps.map((place) => nearer(place, screen).wag);
    assert.ok(Math.max(...wags) > 0.25 && Math.min(...wags) < -0.25 && turns(wags) >= 3, `her hand rocking at the wrist, ${turns(wags)} turns`);
    assert.ok(steps.every((place) => still(further(place, screen))), "her other arm at rest");
    const mid = at("wave", 1, screen);
    assert.ok(steps.every((place) => place.tilt === 0), "not tipped over whole from her feet");
    assert.ok(way * mid.body.side > 0.1 && way * mid.body.shift < -0.05, `her waist curved over toward her hand by ${mid.body.side.toFixed(2)}, her hips out the other way`);
    assert.ok(mid.body.bow > 0.1, `bent forward by ${mid.body.bow.toFixed(2)}`);
    assert.ok(way * mid.body.head.tilt > 0.1 && mid.body.head.nod < 0, "her head tipped the same way, her face kept up");
    assert.ok(mid.face.smile > 0.8 && mid.face.surprise === 0, "smiling");
  }
});

test("waving, her head tips in its own time, after her waist has begun to lean and until after it has begun to straighten", () => {
  const steps = through("wave", right);
  const waist = (w: number) => share(steps, (place) => place.body.side, w);
  const head = (w: number) => share(steps, (place) => place.body.head.tilt, w);
  assert.ok(waist(0.3) > head(0.3) + 0.3, `early, her waist ${waist(0.3).toFixed(2)} of the way and her head ${head(0.3).toFixed(2)}`);
  assert.ok(head(2) > waist(2) + 0.2, `late, her head still ${head(2).toFixed(2)} tipped and her waist ${waist(2).toFixed(2)}`);
});

test("her hand does not rock like a clock: each rock is slower and smaller than the last, and none is hurried", () => {
  const wags = through("wave", right).map((place) => nearer(place, right).wag);
  const peaks = wags.flatMap((wag, k) => (k > 0 && k < wags.length - 1 && Math.abs(wag) > 0.1 && (wag - wags[k - 1]!) * (wags[k + 1]! - wag) < 0 ? [{ at: k * STEP, size: Math.abs(wag) }] : []));
  assert.ok(peaks.length >= 4, `${peaks.length} rocks`);
  const gaps = peaks.slice(1).map((peak, k) => peak.at - peaks[k]!.at);
  assert.ok(gaps[gaps.length - 1]! > gaps[0]! * 1.1, `rocks ${gaps.map((gap) => gap.toFixed(3)).join(", ")} apart`);
  assert.ok(Math.min(...gaps) > 0.16, "no more than three to and fro a second");
  assert.ok(peaks[peaks.length - 1]!.size < peaks[0]!.size * 0.9, "the last smaller than the first");
});

test("she wipes her brow, her head turning away under her hand and her weight with it, and sweeps her hand off", () => {
  for (const screen of [right, left]) {
    const way = inward(screen);
    const steps = through("phew", screen);
    const wiping = at("phew", 1, screen);
    const arm = nearer(wiping, screen);
    assert.ok(arm.swing > 1.8 && arm.bend > 1 && arm.twist < -0.7, "her forearm across her forehead");
    assert.ok(wiping.face.relief > 0.8, "her eyes shut, letting out a breath");
    const drawn = at("phew", 1.25, screen);
    assert.ok(way * drawn.body.head.turn < -0.2, `her head turned away from her hand by ${drawn.body.head.turn.toFixed(2)}`);
    assert.ok(way * drawn.body.shift < -0.25 && way * drawn.body.twist < -0.05, "her weight and her chest going with it");
    const reaching = nearer(at("phew", 0.3, screen), screen);
    assert.ok(reaching.flex > 0.25, "her hand trailing her arm on the way up");
    const [from, to] = [nearer(at("phew", 0.72, screen), screen), nearer(at("phew", 1.42, screen), screen)];
    assert.ok(Math.abs(to.twist - from.twist) > 0.2 && to.raise > from.raise + 0.1, "her hand drawn across from one side to the other");
    const flicked = nearer(at("phew", 1.88, screen), screen);
    assert.ok(flicked.twist > to.twist + 1 && flicked.grip < 0.05 && flicked.raise > 0.12 && flicked.swing < 0.5, "swept out and down to her side off the end of it, her fingers open");
    const quick = (from: number, until: number) => Math.max(...between(steps, from, until).slice(1).map((place, k) => Math.abs(nearer(place, screen).twist - nearer(between(steps, from, until)[k]!, screen).twist)));
    assert.ok(quick(1.42, 1.8) > 2 * quick(0.7, 1.4), "swept away much quicker than it was wiped");
  }
});

test("after it she sags with a long breath out, all of her in it, and springs up again onto her toes, glad", () => {
  for (const screen of [right, left]) {
    const sagged = at("phew", 2.15, screen);
    assert.ok(sagged.body.bow > 0.15 && sagged.body.crouch > 0.1 && sagged.body.head.nod > 0.15, "folded at her waist and knees, her head down");
    assert.ok(sagged.face.relief > 0.6 && sagged.face.open > 0.2, "her mouth open on the breath");
    assert.ok(further(sagged, screen).swing > 0.15, "her other arm hanging forward with her");
    const up = at("phew", 2.85, screen);
    assert.ok(up.body.toes > 0.2 && up.body.bow < 0 && up.body.crouch < 0.02, "up past straight, on her toes");
    assert.ok(up.face.smile > 0.6 && up.face.relief < 0.2, "glad");
    assert.ok(through("phew", screen).every((place) => numbers(further(place, screen)).every((value) => Math.abs(value) < 0.3)), "her other arm never doing much");
  }
});

test("she puts her fringe in place with her wrist and fingers, her arm all but still, her eyes up on it", () => {
  for (const screen of [right, left]) {
    const way = inward(screen);
    const steps = through("bangs", screen);
    const tending = between(steps, 0.7, 1.85);
    const arms = tending.map((place) => nearer(place, screen));
    assert.ok(arms.every((arm) => arm.bend > 1.3 && arm.swing > 0.6 && arm.swing < 1.5 && arm.raise < 0.4), "her hand up at her fringe, her elbow low in front of her");
    assert.ok(range(arms.map((arm) => arm.raise)) < 0.02 && range(arms.map((arm) => arm.swing)) < 0.02 && range(arms.map((arm) => arm.bend)) < 0.02 && range(arms.map((arm) => arm.twist)) < 0.1, "her arm all but still");
    assert.ok(range(arms.map((arm) => arm.flex)) > 0.3 && range(arms.map((arm) => arm.grip)) > 0.2, "her wrist and fingers doing it");
    assert.ok(tending.every((place) => place.body.eyes.nod < -0.12 && way * place.body.eyes.turn > 0.03), "her eyes up on it");
    assert.ok(tending.every((place) => place.body.head.nod > 0.03 && way * place.body.head.tilt > 0.03), "from under a lowered head tipped toward her hand");
    const early = at("bangs", 0.2, screen);
    assert.ok(early.body.eyes.nod < -0.08 && nearer(early, screen).swing < 0.6 * arms[0]!.swing, "her eyes there before her hand");
    assert.ok(steps.every((place) => still(further(place, screen))), "her other arm at rest");
  }
});

test("her two strokes are not alike, with a pause between them", () => {
  const flex = through("bangs", right).map((place) => nearer(place, right).flex);
  const troughs = flex.flatMap((value, k) => (k > 0 && k < flex.length - 1 && value < flex[k - 1]! && value <= flex[k + 1]! && value < -0.1 ? [{ at: k * STEP, size: -value }] : []));
  assert.equal(troughs.length, 2);
  assert.ok(troughs[1]!.size > troughs[0]!.size * 1.2, "the second further than the first");
  const resting = flex.filter((value, k) => k * STEP > troughs[0]!.at && k * STEP < troughs[1]!.at && Math.abs(value - Math.max(...flex)) < 1e-9).length * STEP;
  assert.ok(resting > 0.08, `still for ${resting.toFixed(2)} s between them`);
});

test("done, she is satisfied with it: a nod with her eyes shut in a smile as her hand comes down", () => {
  for (const screen of [right, left]) {
    const steps = through("bangs", screen);
    const finishing = between(steps, 2, 2.86);
    const nods = finishing.map((place) => place.body.head.nod);
    assert.ok(Math.max(...nods) > 0.1 && nods[nods.length - 1]! < 0.03, `a nod of ${Math.max(...nods).toFixed(2)} and up again`);
    const nodded = finishing[nods.indexOf(Math.max(...nods))]!;
    assert.ok(nodded.face.laugh > 0.6 && nodded.face.smile > 0.8, "her eyes shut in a smile");
    assert.ok(nodded.body.eyes.nod > -0.03, "no longer looking up");
    assert.ok(nearer(nodded, screen).swing < 0.8 * nearer(at("bangs", 1.75, screen), screen).swing, "her hand on its way down");
  }
});

test("none of them is hurried: each takes over two seconds, and she is still a moment before any begins", () => {
  for (const gesture of GESTURES) assert.ok(gestureLength(gesture) - TOTTER > 2.2, gesture);
  assert.ok(TOTTER > 0.6);
});

test("whichever she does, her coming is as much longer as it takes, and ends with her at rest", () => {
  for (const gesture of GESTURES) {
    const length = entranceLength("top-left", right, island, gesture);
    assert.ok(Math.abs(length - entranceLength("top-left", right, island, "wave") - (gestureLength(gesture) - gestureLength("wave"))) < 1e-9, gesture);
    assert.deepEqual(entering(length, "top-left", right, island, gesture), resting(right));
    const doing = numbers(entering(length - gestureLength(gesture) / 2, "top-left", right, island, gesture));
    const alone = numbers(gesturing(gesture, gestureLength(gesture) / 2, right));
    assert.ok(doing.length === alone.length && doing.every((value, k) => Math.abs(value - alone[k]!) < 1e-6), `${gesture}: what she is doing once down`);
  }
  assert.equal(entranceLength("top-left", right, island), entranceLength("top-left", right, island, "wave"));
});
