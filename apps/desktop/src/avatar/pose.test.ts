import assert from "node:assert/strict";
import { test } from "node:test";
import { LIMP, STILL } from "./body.ts";
import { blendPose, held, poseAt, type Pose } from "./pose.ts";

const spread = (poses: Pose[], pick: (pose: Pose) => number) => Math.max(...poses.map(pick)) - Math.min(...poses.map(pick));
const over = (voice: Parameters<typeof poseAt>[1]) => Array.from({ length: 80 }, (_, at) => poseAt(at * 0.1, voice, 0));

test("at rest she breathes and sways, never still and never far", () => {
  const poses = over("idle");
  assert.ok(spread(poses, (pose) => pose.upper[0]) > 0.005, "breathing");
  assert.ok(spread(poses, (pose) => pose.head[1]) > 0.05, "looking about");
  for (const pose of poses) for (const angle of [...pose.upper, ...pose.head, ...pose.neck]) assert.ok(Math.abs(angle) < 0.45);
});

test("she leans in and stills to listen, and her own voice moves her head", () => {
  const mean = (poses: Pose[], pick: (pose: Pose) => number) => poses.reduce((sum, pose) => sum + pick(pose), 0) / poses.length;
  const listening = over("listening");
  const thinking = over("thinking");
  const idle = over("idle");
  assert.ok(mean(listening, (pose) => pose.upper[0]) - mean(idle, (pose) => pose.upper[0]) > 0.02, "leaning in to listen");
  const turned = (poses: Pose[]) => Math.max(...poses.map((pose) => Math.abs(pose.head[1])));
  assert.ok(turned(listening) < 0.2 * turned(idle) && turned(thinking) < turned(idle), "her head all but still to listen");
  const swayed = (poses: Pose[]) => Math.max(...poses.map((pose) => Math.abs(pose.upper[2])));
  assert.ok(swayed(listening) < 0.2 * swayed(idle), "and her swaying all but stopped");
  const quiet = poseAt(2, "speaking", 0);
  const loud = poseAt(2, "speaking", 1);
  assert.notDeepEqual(quiet.head, loud.head, "the voice moves the head");
});

test("going from one pose to another is a glide, not a cut", () => {
  const from = poseAt(0, "idle", 0);
  const to = poseAt(0, "thinking", 0);
  const half = blendPose(from, to, 0.5);
  assert.ok(Math.abs(half.head[2] - (from.head[2] + to.head[2]) / 2) < 1e-9);
  assert.deepEqual(blendPose(from, to, 0), from);
  assert.deepEqual(blendPose(from, to, 1), to);
});

test("held, her arms go up from wherever they were, all the way only when fully raised, and swing about it", () => {
  const pose = poseAt(1, "idle", 0);
  assert.deepEqual(held(pose, STILL), pose);
  const up = held(pose, { ...STILL, left: { ...LIMP, raise: 1 }, right: { ...LIMP, raise: 1 } });
  assert.ok(up.shoulderL[2] > 0.2 && up.shoulderR[2] < -0.2, "her shoulders come up with them");
  assert.ok(Math.abs(up.shoulderL[2] + up.armL[2] - 2) < 1e-9 && Math.abs(up.shoulderR[2] + up.armR[2] + 2) < 1e-9, "above her head, shoulder and arm together");
  const half = held(pose, { ...STILL, left: { ...LIMP, raise: 0.5 } });
  assert.ok(half.armL[2] > pose.armL[2] && half.armL[2] < up.armL[2], "halfway");
  assert.deepEqual(half.armR, pose.armR, "the other arm stays");
  assert.deepEqual(up.head, pose.head, "the head is her own");
  const swung = held(pose, { ...STILL, bow: 0.3, left: { ...LIMP, swing: 0.5 }, right: { ...LIMP, swing: 0.5 } });
  assert.ok(swung.armL[0] < pose.armL[0] && swung.armR[0] < pose.armR[0], "both arms swing the same way");
  assert.ok(swung.upper[0] > pose.upper[0] && swung.chest[0] > pose.chest[0], "bowing along her spine, not at one hinge");
  assert.ok(Math.abs(swung.upper[0] + swung.chest[0] - pose.upper[0] - pose.chest[0] - 0.3) < 1e-9, "as far as told in all");
});

test("held, her head turns on top of where it was, her spine curves and turns along its length, and a shrug lifts a shoulder without moving its arm", () => {
  const pose = poseAt(1, "idle", 0);
  const turned = held(pose, { ...STILL, head: { nod: 0.2, turn: 0.3, tilt: 0.1 } });
  assert.ok(Math.abs(turned.head[0] - pose.head[0] - 0.2) < 1e-9 && Math.abs(turned.head[1] - pose.head[1] - 0.3) < 1e-9 && Math.abs(turned.head[2] - pose.head[2] + 0.1) < 1e-9);
  const curved = held(pose, { ...STILL, side: 0.2, twist: 0.4 });
  assert.ok(Math.abs(curved.upper[1] + curved.chest[1] - pose.upper[1] - 0.4) < 1e-9 && curved.chest[1] > 0.1, "turned, waist and chest together");
  assert.ok(Math.abs(curved.upper[2] + curved.chest[2] - pose.upper[2] + 0.2) < 1e-9 && curved.chest[2] < -0.05, "curved over to her left");
  const shrugged = held(pose, { ...STILL, left: { ...LIMP, shrug: 1 } });
  assert.ok(shrugged.shoulderL[2] > 0.2 && shrugged.shoulderR[2] === 0, "one shoulder up");
  assert.ok(Math.abs(shrugged.shoulderL[2] + shrugged.armL[2] - pose.armL[2]) < 1e-9, "its arm hanging as it was");
  const weighted = held(pose, { ...STILL, shift: 1 });
  assert.ok(weighted.upper[2] + weighted.chest[2] < pose.upper[2], "her weight over her left foot, her spine curves back over it");
});
