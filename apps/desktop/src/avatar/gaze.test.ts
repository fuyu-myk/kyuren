import assert from "node:assert/strict";
import { test } from "node:test";
import { looking } from "./gaze.ts";

const TALL = 380;
const stood = { x: 500, y: 900, tilt: 0, turn: 0 };
const eyes = { x: 500, y: 900 - 0.9 * TALL };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test("she looks at what is to the right of the screen by turning to her own left, her eyes going with her head", () => {
  const right = looking(stood, TALL, { x: 1400, y: eyes.y });
  assert.ok(right.head.turn > 0.3 && right.eyes.turn > 0.1 && right.head.tilt > 0, "to her left");
  assert.ok(near(right.head.nod, 0) && near(right.eyes.nod, 0), "level");
  const left = looking(stood, TALL, { x: -400, y: eyes.y });
  assert.ok(near(left.head.turn, -right.head.turn) && near(left.eyes.turn, -right.eyes.turn), "and the other way the same");
});

test("she looks up at what is above her and down at what is below", () => {
  assert.ok(looking(stood, TALL, { x: eyes.x, y: 0 }).head.nod < -0.2);
  assert.ok(looking(stood, TALL, { x: eyes.x, y: 2000 }).head.nod > 0.2);
});

test("however far off to the side something is, it is a glance and never a turn right round", () => {
  for (const x of [600, 1500, 50000]) {
    const { head, eyes: glance } = looking(stood, TALL, { x, y: eyes.y - 300 });
    assert.ok(Math.abs(head.turn) <= 0.55 && Math.abs(head.nod) <= 0.35 && Math.abs(glance.turn) <= 0.2 && Math.abs(glance.nod) <= 0.12);
  }
});

test("turned away from it, her head still turns no further than it can", () => {
  const far = looking({ ...stood, turn: -0.5 }, TALL, { x: 50000, y: eyes.y }).head.turn;
  assert.ok(near(far, 0.55), `turned ${far}`);
  assert.ok(near(looking({ ...stood, turn: 0.5 }, TALL, { x: -50000, y: eyes.y }).head.turn, -0.55));
});

test("turned that way already, her body leaves her head less to turn", () => {
  const point = { x: 1400, y: eyes.y };
  const facing = looking(stood, TALL, point).head.turn;
  assert.ok(near(looking({ ...stood, turn: 0.3 }, TALL, point).head.turn, facing - 0.3));
});

test("leaning, she looks along her own body at what is above her head", () => {
  const leaning = { ...stood, tilt: 0.5 };
  const above = { x: leaning.x + Math.sin(0.5) * 2 * TALL, y: leaning.y - Math.cos(0.5) * 2 * TALL };
  const look = looking(leaning, TALL, above);
  assert.ok(Math.abs(look.head.turn) < 1e-9 && look.head.nod < -0.3);
});

test("she looks only as much as told", () => {
  const point = { x: 1400, y: 100 };
  const [whole, half, none] = [looking(stood, TALL, point), looking(stood, TALL, point, 0.5), looking(stood, TALL, point, 0)];
  assert.ok(near(half.head.turn, whole.head.turn / 2) && near(half.eyes.nod, whole.eyes.nod / 2));
  assert.ok(near(none.head.turn, 0) && near(none.head.nod, 0) && near(none.eyes.turn, 0));
});
