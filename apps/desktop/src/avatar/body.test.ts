import assert from "node:assert/strict";
import { test } from "node:test";
import { addBody, LIMP, mixBody, sided, STILL, type Body } from "./body.ts";

test("mixing two ways of holding herself mixes every part of her, her head, eyes and hands included", () => {
  const other: Body = { ...STILL, crouch: 1, toes: 0.5, head: { nod: 0.4, turn: -0.2, tilt: 0.1 }, eyes: { nod: 0.1, turn: 0.2 }, left: { ...LIMP, flex: 0.6, shrug: 1 } };
  const half = mixBody(STILL, other, 0.5);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  assert.ok(near(half.crouch, 0.5) && near(half.toes, 0.25) && near(half.head.nod, 0.2) && near(half.head.turn, -0.1));
  assert.ok(near(half.eyes.turn, 0.1) && near(half.left.flex, 0.3) && near(half.left.shrug, 0.5) && near(half.right.flex, 0));
  assert.deepEqual(mixBody(STILL, other, 0), STILL);
  assert.deepEqual(mixBody(STILL, other, 1), other);
});

test("one thing she does goes on top of another part by part, and neither is changed by it", () => {
  const landing: Body = { ...STILL, crouch: 0.4, head: { nod: 0.1, turn: 0, tilt: 0 }, right: { ...LIMP, raise: 0.2, bend: 0.1 } };
  const waving: Body = { ...STILL, right: { ...LIMP, bend: 0.5, twist: 0.4 } };
  const both = addBody(landing, waving);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  assert.ok(near(both.crouch, 0.4) && near(both.head.nod, 0.1) && near(both.right.raise, 0.2) && near(both.right.bend, 0.6) && near(both.right.twist, 0.4));
  assert.deepEqual(addBody(landing, STILL), landing);
  assert.deepEqual(STILL.right, LIMP);
  assert.equal(landing.right.bend, 0.1);
});

test("she reaches for what is to the right of the screen with her left hand, and to the left with her right", () => {
  const reaching = { ...LIMP, raise: 1 };
  assert.deepEqual(sided(1, reaching, LIMP), { left: reaching, right: LIMP });
  assert.deepEqual(sided(-1, reaching, LIMP), { left: LIMP, right: reaching });
});
