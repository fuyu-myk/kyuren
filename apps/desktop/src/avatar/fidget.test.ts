import assert from "node:assert/strict";
import { test } from "node:test";
import { STEADY } from "./take.ts";
import { PLAIN } from "./face.ts";
import { fidgeting, fidgetLength, fidgetOf, FIDGETS, idling, WAITING, type Fidget, type Idling } from "./fidget.ts";

const STEP = 1 / 120;
const numbers = (value: unknown): number[] => (typeof value === "number" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(numbers) : []);
const doing = (fidget: Fidget, since = 0): Idling => ({ doing: fidget, since, cut: null, last: null, take: STEADY });

test("every chance lands on something to do, and never on what she was told not to repeat", () => {
  assert.deepEqual([...new Set([0, 0.25, 0.45, 0.65, 0.99, 1].map((chance) => fidgetOf(chance, null)))].sort(), [...FIDGETS].sort());
  for (const last of FIDGETS) for (const chance of [0, 0.5, 0.999]) assert.notEqual(fidgetOf(chance, last), last);
  for (const chance of [0, 0.3, 0.6, 0.999]) assert.ok(!["stretch", "bend"].includes(fidgetOf(chance, "bend")) && !["stretch", "bend"].includes(fidgetOf(chance, "stretch")), "one stretch does not follow the other");
  assert.ok(FIDGETS.includes(fidgetOf(Number.NaN, null)));
});

test("left alone she waits some seconds, does one thing through, and waits again", () => {
  let now = WAITING;
  const begun: number[] = [];
  const did: Fidget[] = [];
  let seed = 7;
  const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 240; t += 1 / 30) {
    const next = idling(now, t, true, chance);
    if (next.doing && !now.doing) begun.push(t), did.push(next.doing);
    if (now.doing && !next.doing) assert.ok(t - now.since >= fidgetLength(now.doing) - 1e-9, "done through to its end");
    now = next;
  }
  assert.ok(begun.length >= 8 && begun.length <= 24, `${begun.length} in four minutes`);
  assert.ok(did.every((one, k) => one !== did[k - 1]), "never the same twice running");
  const gaps = begun.slice(1).map((one, k) => one - begun[k]!);
  assert.ok(Math.min(...gaps) > 8 && Math.max(...gaps) - Math.min(...gaps) > 2, "some seconds apart, not evenly");
});

test("asked something, she does not begin, and what she had begun is let go in a moment", () => {
  assert.equal(idling(WAITING, 50, false, () => 0).doing, null);
  const cut = idling(doing("stretch", 10), 11.5, false, () => 0);
  assert.deepEqual(cut, { doing: "stretch", since: 10, cut: 11.5, last: null, take: STEADY });
  const fading = fidgeting(cut, 11.6, 1)!;
  const whole = fidgeting(doing("stretch", 10), 11.6, 1)!;
  assert.ok(fading.stance.body.left.raise < whole.stance.body.left.raise && fading.stance.body.left.raise > 0, "part let go");
  assert.equal(idling(cut, 12.2, false, () => 0).doing, null, "gone well within a second");
  assert.ok(idling(idling(cut, 12.2, false, () => 0), 12.3, true, () => 0).doing === null, "and not at once into another");
  assert.equal(idling(WAITING, 5, true, () => 0, "nails").doing, "nails", "one asked for begins at once");
});

test("each begins and ends as she stands, with no jump on the way, and only some free her hands", () => {
  for (const fidget of FIDGETS) {
    for (const toward of [1, -1]) {
      const length = fidgetLength(fidget);
      assert.ok(length > 3, `${fidget}: unhurried`);
      const at = (w: number) => fidgeting(doing(fidget), w, toward)!;
      for (const end of [at(0), at(length)]) {
        assert.ok(numbers(end.stance.body).every((value) => Math.abs(value) < 1e-9), `${fidget}: still at its ends`);
        assert.deepEqual(end.stance.face, PLAIN);
        assert.deepEqual(end.freed, { left: 0, right: 0 });
      }
      let was = numbers(at(0));
      for (let w = 0; w <= length; w += STEP) {
        const now = numbers(at(w));
        const moved = Math.max(...now.map((value, k) => Math.abs(value - was[k]!)));
        assert.ok(moved < 0.1, `${fidget} at ${w.toFixed(2)}: moved ${moved.toFixed(2)}`);
        was = now;
      }
      const [near, far] = toward > 0 ? (["left", "right"] as const) : (["right", "left"] as const);
      const both = fidget === "stretch" || fidget === "bend";
      assert.equal(at(length / 2).freed[near], fidget === "vibe" ? 0 : 1, `${fidget}: the hand she uses`);
      assert.equal(at(length / 2).freed[far], both ? 1 : 0, `${fidget}: the other stays behind her unless she uses it too`);
      if (!both) assert.ok(numbers(at(length / 2).stance.body[far]).every((value) => Math.abs(value) < 1e-9), `${fidget}: and is asked nothing`);
    }
  }
  assert.equal(fidgeting(WAITING, 3, 1), null);
});

test("her hands are round from behind her before she uses them, and she is done before they go back", () => {
  for (const fidget of ["bangs", "nails"] as const) {
    const at = (w: number) => fidgeting(doing(fidget), w, 1)!;
    const used = (w: number) => Math.max(...numbers(at(w).stance.body.left).map(Math.abs), ...numbers(at(w).stance.body.right).map(Math.abs));
    assert.ok(used(0.35) < 1e-9 && at(0.35).freed.left > 0.4, `${fidget}: freed first`);
    assert.ok(used(fidgetLength(fidget) - 0.35) < 0.02, `${fidget}: done before they go back`);
  }
  for (const fidget of ["stretch", "bend"] as const) {
    const at = (w: number) => fidgeting(doing(fidget), w, 1)!;
    const raised = (w: number) => at(w).stance.body.left.raise + at(w).stance.body.left.shrug + at(w).stance.body.left.bend;
    assert.ok(raised(0.45) > 0.05 && at(0.45).freed.left < 0.6, `${fidget}: her arms are on their way before they are round, so they never hang and wait`);
    assert.ok(Array.from({ length: 30 }, (_, k) => 0.3 + k / 30).every((w) => raised(w + 1 / 30) !== raised(w)), `${fidget}: and do not stop on the way`);
  }
});

test("what each is: her fringe with no nod, a hand looked over two ways, two stretches, a bob to a beat", () => {
  const mid = (fidget: Fidget, w: number, toward = 1) => fidgeting(doing(fidget), w, toward)!.stance;
  const nods = (fidget: Fidget, from: number, to: number) => Array.from({ length: Math.round((to - from) * 60) }, (_, k) => mid(fidget, from + k / 60).body.head.nod);
  assert.ok(mid("bangs", 1.9).body.left.bend > 1 && mid("bangs", 1.9).body.eyes.nod < -0.1, "her hand at her fringe, her eyes up on it");
  assert.ok(Math.max(...nods("bangs", 2.3, 3.8)) < 0.07, "and no nod after");

  const [out, near] = [mid("nails", 1.9), mid("nails", 3.8)];
  assert.ok(out.body.left.swing > 0.8 && out.body.left.swing < 1 && out.body.left.bend < 1 && out.body.left.roll < -1 && out.body.left.splay > 0.2 && out.body.left.grip < 0.05, "held out, palm away, fingers fanned");
  assert.ok(near.body.left.bend > 1.1 && near.body.left.roll > 1 && near.body.left.grip > 0.6 && near.body.left.splay < 0.05, "then close, palm to her, fingers curled");
  assert.ok(near.body.head.nod > out.body.head.nod && near.body.head.tilt * out.body.head.tilt < 0, "her head tipped the other way to look again");
  for (const toward of [1, -1]) {
    for (const seen of [mid("nails", 1.9, toward).body, mid("nails", 3.8, toward).body]) {
      assert.ok(seen.eyes.nod + seen.head.nod > 0.2 && (seen.eyes.turn + seen.head.turn) * toward > 0.3, "her hand under her eyes, and she looks down and across at it");
    }
  }

  const gather = mid("stretch", 0.4);
  assert.ok(gather.body.crouch > 0.04 && gather.body.bow > 0.05 && gather.body.left.shrug > 0.3 && gather.body.left.raise < 0.1, "she gathers herself before she reaches");
  assert.notEqual(mid("stretch", 1.2).body.left.raise, mid("stretch", 1.2).body.right.raise, "one arm ahead of the other");
  const stretch = mid("stretch", 2.1);
  assert.ok(stretch.body.left.raise > 0.9 && stretch.body.right.raise > 0.9 && stretch.body.toes > 0.4 && stretch.body.bow < -0.08, "arms up, on her toes, her back arched");

  for (const toward of [1, -1]) {
    const bend = mid("bend", 3.3, toward).body;
    const [up, holding] = toward > 0 ? [bend.left, bend.right] : [bend.right, bend.left];
    assert.ok(up.raise > 0.9 && up.bend < 0.2, "one arm straight up");
    assert.ok(holding.raise > 0.8 && holding.bend > 1 && holding.twist > 1.5, "the other folded in behind her head");
    assert.ok(bend.side * toward < -0.4 && bend.shift * toward > 0.3, "curved over away from it, her hips the other way");
    const rising = [0.5, 0.75, 1.0].map((w) => mid("bend", w, toward).body);
    assert.ok(rising.every((body) => Math.abs(body.left.raise - body.right.raise) < 0.02 && body.left.raise > 0.1), "both arms go up together");
    const halfway = mid("bend", 0.95, toward).body;
    assert.ok(halfway.left.bend > 0.3 && halfway.right.bend > 0.3 && halfway.left.flex > 0.2, "their elbows soft and her hands trailing on the way");
    assert.ok(mid("bend", 1.65, toward).body.side * toward > 0.02, "a little the wrong way before she goes over");
  }

  const sides = Array.from({ length: 12 }, (_, beat) => Math.sign(mid("vibe", (beat + 0.5) / 1.85).body.shift));
  assert.deepEqual(sides.slice(2, 10), [-1, -1, 1, 1, -1, -1, 1, 1], "two bobs to a side");
  const bobs = nods("vibe", 1.5, 3.5).filter((nod, k, all) => k > 0 && k < all.length - 1 && nod > all[k - 1]! && nod >= all[k + 1]!).length;
  assert.ok(bobs >= 3 && bobs <= 5, `${bobs} nods in two seconds`);
  assert.ok(mid("vibe", 2.5).face.laugh > 0.6, "her eyes shut");
});
