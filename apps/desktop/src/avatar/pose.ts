import type { Arm, Body } from "@/avatar/body";

export type Voice = "idle" | "listening" | "thinking" | "speaking";

/// Rotations in radians about x, y and z, in the model's own frame.
export type Angles = [number, number, number];

/// The bones moved by hand, every frame, on top of whatever else moves her.
export type Pose = { upper: Angles; neck: Angles; head: Angles; armL: Angles; armR: Angles };

const TAU = Math.PI * 2;
/// Fifteen breaths a minute.
const BREATH = 4;
/// Arms down at her sides from the model's spread rest, and held straight up above her head.
const ARMS_DOWN = 0.8;
const ARMS_UP = 2.0;

/// Where she holds herself at a moment, for what Kyuren is doing: breathing and swaying always,
/// leaning in to listen, tilting her head to think, and nodding with her own voice.
export function poseAt(t: number, voice: Voice, energy: number): Pose {
  const breath = Math.sin((TAU * t) / BREATH);
  const lean = voice === "listening" ? 0.05 : voice === "speaking" ? 0.02 : 0;
  const upper: Angles = [0.012 * breath + lean, 0.025 * Math.sin((TAU * t) / 11), 0.02 * Math.sin((TAU * t) / 7)];
  const neck: Angles = [0, 0, 0];

  const looking = voice === "idle" ? 1 : 0.35;
  let head: Angles = [
    0.04 * Math.sin(t * 0.23),
    looking * (0.12 * Math.sin(t * 0.31) + 0.06 * Math.sin(t * 0.17 + 1)),
    0.03 * Math.sin(t * 0.19),
  ];
  if (voice === "listening") head = [head[0] - 0.05, head[1] + 0.12, head[2] - 0.04];
  if (voice === "thinking") head = [head[0] - 0.08, head[1] - 0.1, head[2] + 0.14];
  if (voice === "speaking") head = [head[0] + 0.06 * energy, head[1], head[2]];

  const swing = 0.015 * breath;
  return { upper, neck, head, armL: [0, 0, -ARMS_DOWN + swing], armR: [0, 0, ARMS_DOWN - swing] };
}

function mixed(a: Angles, b: Angles, k: number): Angles {
  return [a[0] * (1 - k) + b[0] * k, a[1] * (1 - k) + b[1] * k, a[2] * (1 - k) + b[2] * k];
}

export function blendPose(a: Pose, b: Pose, k: number): Pose {
  return {
    upper: mixed(a.upper, b.upper, k),
    neck: mixed(a.neck, b.neck, k),
    head: mixed(a.head, b.head, k),
    armL: mixed(a.armL, b.armL, k),
    armR: mixed(a.armR, b.armR, k),
  };
}

/// The pose as she holds herself in it: arms raised and swung from where they were, and bent
/// forward at the waist. Raised all the way, an arm is straight up whatever it was doing.
export function held(pose: Pose, body: Body): Pose {
  const arm = (angles: Angles, arm: Arm, up: number): Angles => [angles[0] - arm.swing, angles[1], angles[2] + (up - angles[2]) * Math.min(1, arm.raise)];
  return {
    ...pose,
    upper: [pose.upper[0] + body.bow, pose.upper[1], pose.upper[2]],
    armL: arm(pose.armL, body.left, ARMS_UP),
    armR: arm(pose.armR, body.right, -ARMS_UP),
  };
}
