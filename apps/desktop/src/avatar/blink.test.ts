import assert from "node:assert/strict";
import { test } from "node:test";
import { closedAt, nextBlink, over } from "./blink.ts";

const always = (value: number) => () => value;

test("blinks come irregularly, every few seconds, never on a beat", () => {
  const soonest = nextBlink(10, always(0));
  const latest = nextBlink(10, always(0.999));
  assert.ok(soonest.at >= 12.5 && soonest.at <= 13, `soonest at ${soonest.at}`);
  assert.ok(latest.at >= 14.5 && latest.at <= 15.1, `latest at ${latest.at}`);
});

test("a blink closes quickly, opens a little slower, and leaves the eyes open", () => {
  const blink = { at: 5, depth: 1, twice: false };
  assert.equal(closedAt(4.99, blink), 0);
  assert.ok(closedAt(5.03, blink) > 0.4 && closedAt(5.03, blink) < 1);
  assert.equal(closedAt(5.07, blink), 1);
  assert.ok(closedAt(5.12, blink) > 0 && closedAt(5.12, blink) < 1, "opening");
  assert.equal(closedAt(5.3, blink), 0);
  assert.equal(over(5.3, blink), true);
  assert.equal(over(5.1, blink), false);
});

test("some blinks only half close, and some come twice", () => {
  const half = { at: 0, depth: 0.55, twice: false };
  assert.ok(Math.abs(closedAt(0.07, half) - 0.55) < 1e-9);
  const twice = { at: 0, depth: 1, twice: true };
  assert.equal(over(0.3, twice), false, "the second has not happened yet");
  assert.ok(closedAt(0.07 + 0.3, twice) > 0.9, "the second closes as the first did");
  assert.equal(over(0.7, twice), true);
});
