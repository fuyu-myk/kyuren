import assert from "node:assert/strict";
import { test } from "node:test";
import { BEHIND, fastest, hangOf, LETS_GO, swingOf, swungAt } from "./swing.ts";

const near = (a: number, b: number, within = 1e-9) => Math.abs(a - b) <= within;
const ARRIVALS = [0, 1, 3.5, 6, 9];
const WAYS = [1, -1];
const FLINGS = [0.5, 3, 6];

test("the faster she arrives the wider she swings, but never so little it is no swing nor so far she goes over", () => {
  const [slow, middling, fast] = [swingOf(1, 1), swingOf(3.5, 1), swingOf(9, 1)];
  assert.ok(slow.wide < middling.wide && middling.wide < fast.wide);
  assert.equal(swingOf(0, 1).wide, slow.wide);
  assert.equal(swingOf(20, 1).wide, fast.wide);
  assert.ok(slow.wide > BEHIND && fast.wide < Math.PI / 3);
});

test("she starts her swing as far behind her hand and as fast as she arrived, whichever way it first carries her", () => {
  for (const arriving of ARRIVALS) {
    for (const first of WAYS) {
      const { far, rate } = swungAt(swingOf(arriving, first), 3, 0);
      assert.ok(near(far, -first * BEHIND), `arriving at ${arriving}: ${far}`);
      assert.ok(near(rate, first * arriving), `arriving at ${arriving}: swinging at ${rate}`);
    }
  }
});

test("arriving the other way she swings out and back before she passes under her hand, so she is let go sooner", () => {
  assert.ok(swingOf(3.5, -1).under < swingOf(3.5, 1).under);
});

test("her swing becomes the fling that lets her go with no jump between them, at the speed asked for", () => {
  for (const arriving of ARRIVALS) {
    for (const first of WAYS) {
      for (const fling of FLINGS) {
        const swing = swingOf(arriving, first);
        const [before, after] = [swungAt(swing, fling, swing.under - 1e-7), swungAt(swing, fling, swing.under + 1e-7)];
        assert.ok(near(before.far, after.far, 1e-5) && near(before.rate, after.rate, 1e-4), `${arriving} ${first} ${fling}: ${before.rate} then ${after.rate}`);
        const under = swungAt(swing, fling, swing.under);
        assert.ok(near(under.far, 0, 1e-9) && near(under.rate, fastest(swing), 1e-9), "under her hand, going toward where she rests at her fastest");
        const gone = swungAt(swing, fling, hangOf(swing, fling));
        assert.ok(near(gone.far, LETS_GO) && near(gone.rate, fling), `${arriving} ${first} ${fling}: let go at ${gone.far} going ${gone.rate}`);
      }
    }
  }
});

test("every moment of her swing follows on from the last", () => {
  for (const arriving of ARRIVALS) {
    for (const first of WAYS) {
      const swing = swingOf(arriving, first);
      const length = hangOf(swing, 3);
      for (let h = 1 / 240; h < length; h += 1 / 240) {
        const [was, now] = [swungAt(swing, 3, h - 1 / 240), swungAt(swing, 3, h)];
        assert.ok(Math.abs(now.far - was.far) < 0.05 && Math.abs(now.rate - was.rate) < 0.5, `${arriving} ${first} at ${h.toFixed(3)}: ${was.rate} then ${now.rate}`);
      }
    }
  }
});
