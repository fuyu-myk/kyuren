import assert from "node:assert/strict";
import { test } from "node:test";
import type { Object3D } from "three";
import { STILL } from "./body.ts";
import { PLAIN } from "./face.ts";
import { gripped, UNMOVED, type Moved } from "./grip.ts";
import type { Placement } from "./placement.ts";
import type { Rig } from "./rig.ts";

const SCALE = 20;
const place = (holds: Placement["holds"]): Placement => ({ x: 0, y: 0, tilt: 0, turn: 0, body: STILL, face: PLAIN, standing: false, whole: true, holds });
/// A figure standing at a point in her world, her hand a little off where she is told it is.
const figure = (x: number, y: number, hand: { x: number; y: number }) => {
  const mesh = { position: { x, y } };
  const rig = { hand: () => ({ x: mesh.position.x + hand.x, y: mesh.position.y + hand.y }) };
  return { mesh, step: (was: Moved, at: Placement, dt: number) => gripped(was, mesh as unknown as Object3D, rig as unknown as Rig, at, SCALE, dt) };
};
const near = (a: number, b: number, within = 1e-9) => Math.abs(a - b) <= within;

test("holding firmly, all of her is moved so her hand is on what she holds", () => {
  const one = figure(3, -4, { x: 1.5, y: 9 });
  const moved = one.step(UNMOVED, place({ left: true, at: { x: 100, y: 60 }, firm: 1 }), 1 / 120);
  assert.ok(near(one.mesh.position.x + 1.5, 100 / SCALE) && near(one.mesh.position.y + 9, -60 / SCALE), "her hand on it");
  assert.ok(near(moved.x, 100 / SCALE - 4.5) && near(moved.y, -60 / SCALE - 5));
});

test("reaching, her hand is brought only part of the way", () => {
  const one = figure(0, 0, { x: 2, y: 10 });
  const moved = one.step(UNMOVED, place({ left: true, at: { x: 80, y: -240 }, firm: 0.25 }), 1 / 120);
  assert.ok(near(moved.x, 0.25 * (4 - 2)) && near(moved.y, 0.25 * (12 - 10)));
});

test("a frame that took no time, or seemed to take less, neither moves her nor loses how she was going", () => {
  const going: Moved = { x: 2, y: -1, vx: 3, vy: -4 };
  for (const dt of [0, -0.004]) {
    assert.deepEqual(figure(0, 0, { x: 0, y: 0 }).step(going, place(null), dt), going);
    const held = figure(0, 0, { x: 0, y: 0 }).step(going, place({ left: true, at: { x: 2 * SCALE, y: SCALE }, firm: 1 }), dt);
    assert.deepEqual(held, going);
  }
});

test("she is kept on what she holds and drifts back from it up and down as well as across", () => {
  let moved = UNMOVED;
  for (let k = 0; k <= 30; k++) moved = figure(0, 0, { x: 0, y: 0 }).step(moved, place({ left: false, at: { x: 0, y: -SCALE * (1 + 2 * k / 120) }, firm: 1 }), 1 / 120);
  assert.ok(near(moved.y, 1.5) && near(moved.vy, 2, 1e-6) && moved.x === 0 && moved.vx === 0);
  const next = figure(0, 0, { x: 0, y: 0 }).step(moved, place(null), 1 / 120);
  assert.ok(next.y > moved.y && next.y - moved.y < 2 / 120 && next.x === 0);
  for (let k = 0; k < 120; k++) moved = figure(0, 0, { x: 0, y: 0 }).step(moved, place(null), 1 / 120);
  assert.ok(Math.abs(moved.y) < 0.01);
});

test("with nothing held she is left where she is", () => {
  const one = figure(3, -4, { x: 1.5, y: 9 });
  assert.deepEqual(one.step(UNMOVED, place(null), 1 / 120), UNMOVED);
  assert.deepEqual(one.mesh.position, { x: 3, y: -4 });
});

test("let go, she drifts back to where she would have been, going on at first as she was going", () => {
  for (const rate of [60, 120, 240]) {
    const dt = 1 / rate;
    const CREEP = 3;
    let moved = UNMOVED;
    const offsets: number[] = [];
    // Held, she is moved a little further each moment, as her back curves under her hand.
    for (let k = 0; k <= rate / 4; k++) {
      moved = figure(0, 0, { x: 0, y: 0 }).step(moved, place({ left: true, at: { x: SCALE * (1 + CREEP * k * dt), y: 0 }, firm: 1 }), dt);
      offsets.push(moved.x);
    }
    const held = offsets.length;
    const last = offsets[held - 1]!;
    for (let k = 0; k < rate; k++) {
      moved = figure(0, 0, { x: 0, y: 0 }).step(moved, place(null), dt);
      offsets.push(moved.x);
    }
    const freed = offsets.slice(held);
    assert.ok(freed[0]! > last && freed[0]! - last < CREEP * dt * 1.01, `at ${rate} a second: she goes on the way she was going, no faster`);
    assert.ok(Math.max(...freed) < last + CREEP / 12, `at ${rate} a second: no further than her speed carries her`);
    assert.ok(Math.min(...freed) >= 0, `at ${rate} a second: never past where she would have been`);
    assert.ok(freed[freed.length - 1]! < 0.01, `at ${rate} a second: back there within a second`);
  }
  // Seen finely, her speed as she lets go is the speed she had.
  let moved: Moved = { x: 2, y: 0, vx: 3, vy: 0 };
  moved = figure(0, 0, { x: 0, y: 0 }).step(moved, place(null), 1 / 2400);
  assert.ok(near((moved.x - 2) * 2400, 3, 0.2) && near(moved.vx, 3, 0.2));
});

test("she drifts back the same however often she is drawn", () => {
  const after = (rate: number) => {
    let moved: Moved = { x: 2, y: -1, vx: 4, vy: 0 };
    for (let k = 0; k < rate / 4; k++) moved = figure(0, 0, { x: 0, y: 0 }).step(moved, place(null), 1 / rate);
    return moved;
  };
  const [slow, fast] = [after(60), after(240)];
  assert.ok(near(slow.x, fast.x, 1e-9) && near(slow.y, fast.y, 1e-9) && near(slow.vx, fast.vx, 1e-9));
});
