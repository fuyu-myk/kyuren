import assert from "node:assert/strict";
import { test } from "node:test";
import { restingRect } from "./rest.ts";

test("she rests at the bottom right, on the Dock's edge and clear of it, sized to the screen", () => {
  const clear = { x: 0, y: 37, width: 1512, height: 875 };
  const rect = restingRect(clear, 0.75);
  assert.equal(rect.y + rect.height, clear.y + clear.height, "standing on the edge above the Dock");
  assert.ok(rect.x + rect.width <= clear.x + clear.width && rect.x + rect.width > clear.x + clear.width - 40, "at the right");
  assert.ok(rect.height > 300 && rect.height < 420, `${rect.height} tall`);
  assert.ok(Math.abs(rect.width / rect.height - 0.75) < 1e-9);
});

test("a small or a tall screen keeps her a sensible size", () => {
  assert.ok(restingRect({ x: 0, y: 0, width: 800, height: 400 }, 0.75).height >= 240);
  assert.ok(restingRect({ x: 0, y: 0, width: 3000, height: 2000 }, 0.75).height <= 520);
});
