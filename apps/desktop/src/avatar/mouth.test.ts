import assert from "node:assert/strict";
import { test } from "node:test";
import { CLOSED, mouthStep, vowelsOf } from "./mouth.ts";

test("the mouth opens fast with the voice and closes a little slower, and only while speaking", () => {
  let mouth = CLOSED;
  for (let frame = 0; frame < 6; frame++) mouth = mouthStep(mouth, 0.5, true, 1 / 60);
  assert.ok(mouth.open > 0.5, `opened to ${mouth.open} in a tenth of a second`);
  const loud = mouth.open;
  mouth = mouthStep(mouth, 0, true, 1 / 60);
  assert.ok(mouth.open < loud && mouth.open > loud * 0.6, "closing is not a snap");
  for (let frame = 0; frame < 60; frame++) mouth = mouthStep(mouth, 0, true, 1 / 60);
  assert.ok(mouth.open < 0.01, "closed again in silence");
  for (let frame = 0; frame < 60; frame++) mouth = mouthStep(mouth, 0.8, false, 1 / 60);
  assert.ok(mouth.open < 0.01, "the user's own voice does not move her mouth");
});

test("an open mouth is more than one shape, and a closed one is none", () => {
  const shut = vowelsOf({ open: 0 }, 3);
  assert.ok(Object.values(shut).every((weight) => weight === 0));
  const shapes = [0.1, 0.4, 0.7, 1.3].map((t) => vowelsOf({ open: 0.8 }, t));
  assert.ok(shapes.every((shape) => shape.あ > 0.3 && shape.あ <= 1));
  const others = new Set(shapes.map((shape) => (shape.お > shape.い ? "o" : "i")));
  assert.equal(others.size, 2, "it does not hold one shape the whole time");
  for (const shape of shapes) for (const weight of Object.values(shape)) assert.ok(weight >= 0 && weight <= 1);
});
