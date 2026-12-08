import type { Arm, Body } from "@/avatar/body";

export type Voice = "idle" | "listening" | "thinking" | "speaking";

/// Rotations in radians about x, y and z, in the model's own frame.
export type Angles = [number, number, number];

/// The bones moved by hand, every frame, on top of whatever else moves her.
export type Pose = { upper: Angles; chest: Angles; neck: Angles; head: Angles; shoulderL: Angles; shoulderR: Angles; armL: Angles; armR: Angles };

const TAU = Math.PI * 2;
/// Fifteen breaths a minute.
export const BREATH = 4;
/// Arms down at her sides from the model's spread rest, and held straight up above her head.
const ARMS_DOWN = 0.8;
const ARMS_UP = 2.0;
/// Her spine bends half at the waist and half at the chest, so it curves rather than hinges.
const AT_CHEST = 0.5;
/// A shoulder comes up this far, in radians, with a full shrug or as its arm goes from level to
/// overhead, as a shoulder blade turns with the arm it carries.
const SHRUG = 0.3;
const LEVEL_ARM = 0.5;
/// Her weight over one foot, her spine curves back this far, in radians, to keep her head over it.
const COUNTER = 0.1;
const NONE: Angles = [0, 0, 0];

/// Where she holds herself at a moment, for what Kyuren is doing: breathing always, swaying and
/// looking about unless she is listening, when she all but stops, and nodding with her own voice.
export function poseAt(t: number, voice: Voice, energy: number): Pose {
  const breath = Math.sin((TAU * t) / BREATH);
  const lean = voice === "listening" ? 0.05 : voice === "speaking" ? 0.02 : 0;
  const sways = voice === "listening" ? 0.15 : 1;
  const upper: Angles = [0.012 * breath + lean, sways * 0.025 * Math.sin((TAU * t) / 11), sways * 0.02 * Math.sin((TAU * t) / 7)];
  const neck: Angles = [0, 0, 0];

  const looking = voice === "idle" ? 1 : voice === "listening" ? 0.1 : 0.35;
  let head: Angles = [
    sways * 0.04 * Math.sin(t * 0.23),
    looking * (0.12 * Math.sin(t * 0.31) + 0.06 * Math.sin(t * 0.17 + 1)),
    sways * 0.03 * Math.sin(t * 0.19),
  ];
  if (voice === "speaking") head = [head[0] + 0.06 * energy, head[1], head[2]];

  const swing = 0.015 * breath;
  return { upper, chest: NONE, neck, head, shoulderL: NONE, shoulderR: NONE, armL: [0, 0, -ARMS_DOWN + swing], armR: [0, 0, ARMS_DOWN - swing] };
}

function mixed(a: Angles, b: Angles, k: number): Angles {
  return [a[0] * (1 - k) + b[0] * k, a[1] * (1 - k) + b[1] * k, a[2] * (1 - k) + b[2] * k];
}

export function blendPose(a: Pose, b: Pose, k: number): Pose {
  return {
    upper: mixed(a.upper, b.upper, k),
    chest: mixed(a.chest, b.chest, k),
    neck: mixed(a.neck, b.neck, k),
    head: mixed(a.head, b.head, k),
    shoulderL: mixed(a.shoulderL, b.shoulderL, k),
    shoulderR: mixed(a.shoulderR, b.shoulderR, k),
    armL: mixed(a.armL, b.armL, k),
    armR: mixed(a.armR, b.armR, k),
  };
}

const added = (a: Angles, b: Angles, k = 1): Angles => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/// How far a shoulder comes up, in radians, for how its arm is held.
function lifted(arm: Arm): number {
  const overhead = Math.min(1, Math.max(0, (arm.raise - LEVEL_ARM) / (1 - LEVEL_ARM)));
  return SHRUG * Math.min(1, arm.shrug + overhead);
}

/// The pose as she holds herself in it: her spine bent, curved and turned along its length, her
/// head turned on top of where it was, and her arms raised and swung from where they were. Raised
/// all the way, an arm is straight up whatever it was doing, its shoulder up with it.
export function held(pose: Pose, body: Body): Pose {
  const spine: Angles = [body.bow, body.twist, -body.side - COUNTER * body.shift];
  const [upL, upR] = [lifted(body.left), lifted(body.right)];
  const arm = (angles: Angles, arm: Arm, up: number, shoulder: number): Angles => [angles[0] - arm.swing, angles[1], angles[2] + (up - angles[2]) * Math.min(1, arm.raise) - shoulder];
  return {
    ...pose,
    upper: added(pose.upper, spine, 1 - AT_CHEST),
    chest: added(pose.chest, spine, AT_CHEST),
    head: added(pose.head, [body.head.nod, body.head.turn, -body.head.tilt]),
    shoulderL: added(pose.shoulderL, [0, 0, upL]),
    shoulderR: added(pose.shoulderR, [0, 0, -upR]),
    armL: arm(pose.armL, body.left, ARMS_UP, upL),
    armR: arm(pose.armR, body.right, -ARMS_UP, -upR),
  };
}
