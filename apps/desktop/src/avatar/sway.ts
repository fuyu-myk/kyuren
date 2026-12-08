import type { Placement } from "./entrance.ts";
import { GRAVITY } from "./flight.ts";

/// How far her upper body gives from how she holds it, in radians: forward at the waist, over
/// toward her left, and turned toward her left.
export type Lean = { bend: number; side: number; twist: number };

/// Her upper body as it swings on her hips: how it leans, how fast that is changing, and how her
/// hips were moving and turning when it was last moved.
export type Sway = { lean: Lean; rate: Lean; was: Was | null };
/// How fast her hips were going is not known on the first frame she is seen, nor after a pause.
type Was = { x: number; y: number; v: { x: number; y: number } | null; turn: number; spin: number };

export const UPRIGHT: Lean = { bend: 0, side: 0, twist: 0 };
export const STILLED: Sway = { lean: UPRIGHT, rate: UPRIGHT, was: null };

/// It swings back about twice a second, the swing dying away over a second or so.
const OMEGA = 2 * Math.PI * 1.8;
const DAMPING = 0.35;
/// Her weight is about at her hips, this far up her.
const HIPS = 0.55;
/// How far she gives to what she feels, in radians a second for each of her heights a second her
/// hips are pushed by: bowing under her weight more than she straightens without it.
const HEAVIER = 1.2;
const LIGHTER = 0.4;
const SIDEWAYS = 1.1;
const TURNING = 0.4;
const LIMIT = 0.3;
/// A pause longer than this between frames is not motion she feels.
const GAP = 0.1;

const clamped = (x: number) => Math.max(-LIMIT, Math.min(LIMIT, x));

function hipsOf(at: Placement, tall: number): { x: number; y: number } {
  return { x: at.x / tall + Math.sin(at.tilt) * HIPS, y: at.y / tall - Math.cos(at.tilt) * HIPS };
}

/// What she feels in a moment, beyond standing still: heavier along her body (positive) or
/// lighter, and pushed toward the screen's right as she leans (positive) or its left.
function felt(dvx: number, dvy: number, tilt: number, dt: number): { heavier: number; across: number } {
  const jx = -dvx;
  const jy = GRAVITY * dt - dvy;
  const along = jx * Math.sin(tilt) - jy * Math.cos(tilt);
  return { heavier: -(along + GRAVITY * dt), across: jx * Math.cos(tilt) + jy * Math.sin(tilt) };
}

function sprung(lean: number, rate: number, push: number, dt: number): [number, number] {
  const kicked = rate + push;
  const next = kicked + (-OMEGA * OMEGA * lean - 2 * DAMPING * OMEGA * kicked) * dt;
  const moved = lean + next * dt;
  const held = clamped(moved);
  return [held, held === moved ? next : 0];
}

/// Her upper body a moment on, from where she has got to: it lags as her hips are pushed and
/// turned, bows as she lands and straightens as she flies, and springs back to how she holds it.
export function swayed(sway: Sway, at: Placement, tall: number, dt: number): Sway {
  const hips = hipsOf(at, tall);
  const was = sway.was;
  const v = was && dt > 0 && tall > 0 ? { x: (hips.x - was.x) / dt, y: (hips.y - was.y) / dt } : null;
  const spin = was && dt > 0 ? (at.turn - was.turn) / dt : 0;
  if (!was?.v || !v || dt > GAP) return { ...sway, was: { ...hips, v: v && dt <= GAP && Number.isFinite(v.x + v.y) ? v : null, turn: at.turn, spin: Number.isFinite(spin) ? spin : 0 } };
  const { heavier, across } = felt(v.x - was.v.x, v.y - was.v.y, at.tilt, dt);
  const forward = across * Math.sin(at.turn);
  const sideways = across * Math.cos(at.turn);
  const [bend, bendRate] = sprung(sway.lean.bend, sway.rate.bend, (heavier > 0 ? HEAVIER : LIGHTER) * heavier + SIDEWAYS * forward, dt);
  const [side, sideRate] = sprung(sway.lean.side, sway.rate.side, SIDEWAYS * sideways, dt);
  const [twist, twistRate] = sprung(sway.lean.twist, sway.rate.twist, -TURNING * (spin - was.spin), dt);
  return { lean: { bend, side, twist }, rate: { bend: bendRate, side: sideRate, twist: twistRate }, was: { ...hips, v, turn: at.turn, spin } };
}
