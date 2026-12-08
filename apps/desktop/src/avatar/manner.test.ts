import assert from "node:assert/strict";
import { test } from "node:test";
import { bearing, IDLE, mannerOf, MANNERS, turning, type Manner, type Manners } from "./manner.ts";

const only = (manner: Manner): Manners => ({ ...IDLE, idle: 0, [manner]: 1 });
const times = (length: number, step: number) => Array.from({ length: Math.round(length / step) }, (_, k) => k * step);
const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);

test("each voice has its manner, and thinking one of two by chance", () => {
  assert.equal(mannerOf("idle", 0.9), "idle");
  assert.equal(mannerOf("listening", 0.1), "listening");
  assert.equal(mannerOf("speaking", 0.1), "speaking");
  assert.deepEqual([mannerOf("thinking", 0.2), mannerOf("thinking", 0.8)], ["pondering", "musing"]);
});

test("she passes from one manner to another over a few tenths of a second, always wholly in some mix of them", () => {
  let now = IDLE;
  for (const _ of times(0.1, 1 / 120)) now = turning(now, "pondering", 1 / 120);
  assert.ok(now.pondering > 0.2 && now.pondering < 0.5, `part of the way after a tenth of a second: ${now.pondering.toFixed(2)}`);
  for (const _ of times(2.5, 1 / 60)) now = turning(now, "pondering", 1 / 60);
  assert.ok(now.pondering > 0.99 && now.idle < 0.01);
  assert.ok(Math.abs(MANNERS.reduce((sum, one) => sum + now[one], 0) - 1) < 1e-9);
  assert.deepEqual(turning(now, "idle", 0), now);
});

test("idle and listening, her hands are behind her back; speaking, they hang", () => {
  for (const manner of ["idle", "listening"] as const) {
    const { arms, held } = bearing(4, only(manner));
    assert.equal(held, 1);
    for (const arm of [arms.left, arms.right]) assert.ok(arm.swing < -0.2 && arm.twist < -2 && arm.bend > 0.5, `${manner}: back and turned in behind her`);
    assert.notDeepEqual(arms.left, arms.right, "one not the mirror of the other");
  }
  assert.equal(bearing(4, only("speaking")).held, 0);
});

test("idle, her eyes go from place to place at odd moments and stay a while, her head following less and later", () => {
  const eyes = times(120, 1 / 60).map((t) => bearing(t, IDLE).eyes);
  const moving = eyes.map((now, k) => (k > 0 ? Math.hypot(now.turn - eyes[k - 1]!.turn, now.nod - eyes[k - 1]!.nod) > 1e-6 : false));
  const starts = moving.flatMap((now, k) => (now && !moving[k - 1] ? [k / 60] : []));
  assert.ok(starts.length > 15 && starts.length < 80, `${starts.length} glances in two minutes`);
  const gaps = starts.slice(1).map((start, k) => start - starts[k]!);
  assert.ok(Math.max(...gaps) > 2.5 * Math.min(...gaps), "at uneven times");
  assert.ok(moving.filter(Boolean).length < 0.3 * moving.length, "mostly resting on something");
  assert.ok(eyes.every((one) => Math.abs(one.turn) <= 0.2 && Math.abs(one.nod) <= 0.15), "within what her eyes can turn");
  assert.ok(eyes.filter((one) => one.turn === 0 && one.nod === 0).length > 0.1 * eyes.length, "often back on whoever she faces");
  const heads = times(120, 1 / 60).map((t) => bearing(t, IDLE).head.turn);
  assert.ok(Math.max(...heads.map(Math.abs)) < Math.max(...eyes.map((one) => Math.abs(one.turn))));
});

test("listening, she looks up at one place, nods now and then, and all but stops swaying", () => {
  const at = times(60, 1 / 60).map((t) => bearing(t, only("listening")));
  assert.ok(at.every((one) => one.eyes.nod < -0.05 && one.eyes.turn === 0), "her eyes up and still");
  const nods = at.map((one) => one.head.nod);
  assert.ok(Math.min(...nods) < -0.08 && Math.max(...nods) > 0, "her head up, coming down in a nod");
  const down = nods.flatMap((nod, k) => (nod > -0.03 && nods[k - 1]! <= -0.03 ? [k / 60] : []));
  assert.ok(down.length >= 10 && down.length <= 45, `${down.length} nods a minute`);
  const gaps = down.slice(1).map((one, k) => one - down[k]!);
  assert.ok(Math.max(...gaps) > 1.8 * Math.min(...gaps), "not on a beat");
  assert.ok(at[0]!.sway < 0.2 && bearing(0, IDLE).sway === 1);
});

test("thinking, a fist is at her chin with her other arm across her or on her hip, her head tipped, glancing up now and then", () => {
  for (const [manner, chin, other] of [["pondering", "left", "right"], ["musing", "right", "left"]] as const) {
    const at = times(60, 1 / 30).map((t) => bearing(t, only(manner)));
    const { arms } = at[0]!;
    assert.ok(arms[chin].bend > 1.4 && arms[chin].swing > 0.4 && arms[chin].grip > 0.4, `${manner}: a fist up at her chin`);
    assert.ok(arms[chin].flex < 0 && arms[other].flex < 0, `${manner}: her wrists back, her hands clear of her cuffs`);
    assert.ok(manner === "pondering" ? arms[other].twist < -1.2 && arms[other].swing > 0.2 : arms[other].raise > 0.2 && arms[other].bend > 0.9, `${manner}: her other arm`);
    const side = chin === "left" ? 1 : -1;
    assert.ok(at.every((one) => side * one.head.tilt > 0.1), "her head tipped toward her hand");
    const up = at.map((one) => one.eyes.nod);
    assert.ok(Math.min(...up) < -0.1 && up.filter((nod) => nod < -0.05).length < 0.6 * up.length && up.filter((nod) => nod < -0.05).length > 0.1 * up.length, "her eyes up some of the time");
  }
});

test("nothing of how she stands jumps from one moment to the next, in any manner or between two", () => {
  const mixes = [...MANNERS.map(only), { ...IDLE, idle: 0.5, pondering: 0.5 }];
  for (const mix of mixes) {
    let was = numbers(bearing(0, mix));
    for (const t of times(40, 1 / 120)) {
      const now = numbers(bearing(t, mix));
      assert.ok(Math.max(...now.map((value, k) => Math.abs(value - was[k]!))) < 0.03, `at ${t.toFixed(2)}`);
      was = now;
    }
  }
});

test("between holds turned far apart her elbows straighten on the way, and between like holds they do not", () => {
  const mixed = (from: "idle" | "listening", to: "pondering" | "musing" | "listening", k: number) => bearing(4, { ...only(from), [from]: 1 - k, [to]: k });
  for (const to of ["pondering", "musing"] as const) {
    const [start, half, end] = [mixed("idle", to, 0), mixed("idle", to, 0.5), mixed("idle", to, 1)];
    for (const side of ["left", "right"] as const) {
      assert.ok(half.arms[side].bend < 0.4, `${to} ${side}: nearly straight half way, ${half.arms[side].bend.toFixed(2)}`);
      assert.ok(start.arms[side].bend > 0.7 && end.arms[side].bend > 1, `${to} ${side}: folded at either end`);
      assert.ok(half.arms[side].raise > Math.max(start.arms[side].raise, end.arms[side].raise) / 2 + 0.05, `${to} ${side}: lifted out past her hip half way`);
      assert.equal(start.arms[side].raise, 0, `${to} ${side}: and not while she holds it`);
    }
    let was = start.arms.left.bend;
    for (let k = 0.01; k <= 1; k += 0.01) {
      const now = mixed("idle", to, k).arms.left.bend;
      assert.ok(Math.abs(now - was) < 0.15, `${to}: no jump at ${k.toFixed(2)}`);
      was = now;
    }
  }
  assert.deepEqual(mixed("idle", "listening", 0.5).arms, mixed("idle", "listening", 0).arms);
});
