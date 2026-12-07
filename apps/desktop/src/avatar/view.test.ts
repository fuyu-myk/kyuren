import assert from "node:assert/strict";
import { test } from "node:test";
import { frustumOf, restingFeet, viewOf, worldOf } from "./view.ts";

test("her view is as wide as the wider of her sides with room for her hair to swing, and as tall as she is", () => {
  const view = viewOf({ left: -10.4, right: 9.7, top: 21.9 });
  assert.ok(view.width / 2 >= 11.41, `${view.width / 2} either side holds her hair at its widest while she moves`);
  assert.ok(view.width / 2 < 14, "and not so wide that a frame is mostly empty");
  assert.ok(view.height > 21.9 && view.height < 23, `${view.height} tall`);
});

test("a figure leaning to one side still has the whole of it in view, centred where she stands", () => {
  const view = viewOf({ left: -3, right: 8, top: 20 });
  assert.ok(view.width / 2 > 8);
});

test("a frame on the screen shows the same part of her world wherever it is cut, so moving between frames moves nothing", () => {
  const scale = 17;
  const whole = frustumOf({ x: 0, y: 0, width: 1512, height: 982 }, scale);
  const resting = frustumOf({ x: 1100, y: 500, width: 400, height: 380 }, scale);
  assert.deepEqual(whole, { left: 0, right: 1512 / scale, top: -0, bottom: -982 / scale });
  assert.deepEqual(resting, { left: 1100 / scale, right: 1500 / scale, top: -500 / scale, bottom: -880 / scale });
  assert.deepEqual(worldOf({ x: 1300, y: 870 }, scale), { x: 1300 / scale, y: -870 / scale });
});

test("resting, her feet are just above the bottom of her frame and in its middle", () => {
  const feet = restingFeet({ x: 1100, y: 500, width: 400, height: 380 });
  assert.equal(feet.x, 1300);
  assert.ok(feet.y < 880 && feet.y > 870);
});
