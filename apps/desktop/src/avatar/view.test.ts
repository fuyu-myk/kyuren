import assert from "node:assert/strict";
import { test } from "node:test";
import { viewOf } from "./view.ts";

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
