export type Point = { x: number; y: number };

/// She falls as someone of her height would, a little faster, in her heights per second squared.
export const GRAVITY = 9;

export const clamp = (x: number): number => Math.min(1, Math.max(0, x));

export function smooth(from: number, to: number, x: number): number {
  const k = clamp((x - from) / (to - from));
  return k * k * (3 - 2 * k);
}

export const easeInOut = (x: number): number => (1 - Math.cos(Math.PI * clamp(x))) / 2;

/// Up along her body, leaning clockwise by a tilt, on a screen whose y runs downward.
export function axis(tilt: number): Point {
  return { x: Math.sin(tilt), y: -Math.cos(tilt) };
}

/// Turning and flying, she turns about her middle, not her feet.
export function middleOf(feet: Point, tilt: number, tall: number): Point {
  const up = axis(tilt);
  return { x: feet.x + (up.x * tall) / 2, y: feet.y + (up.y * tall) / 2 };
}

/// Thrown from one point so as to come down on another a time later, under a gravity: where it is
/// after a while.
export function thrown(from: Point, to: Point, length: number, gravity: number, t: number): Point {
  const rise = (to.y - from.y - (gravity * length * length) / 2) / length;
  return { x: from.x + ((to.x - from.x) * t) / length, y: from.y + rise * t + (gravity * t * t) / 2 };
}

/// Her weight is about at her hips, this far up her, and a full crouch lowers them by about this
/// share of her height.
export const HIPS = 0.55;
export const SINKS = 0.21;

export function hipsOf(feet: Point, tilt: number, tall: number): Point {
  const up = axis(tilt);
  return { x: feet.x + up.x * tall * HIPS, y: feet.y + up.y * tall * HIPS };
}

export function feetBelow(hips: Point, tilt: number, tall: number): Point {
  const up = axis(tilt);
  return { x: hips.x - up.x * tall * HIPS, y: hips.y - up.y * tall * HIPS };
}

/// Brought to rest somewhere from where it is and how fast it is going, as a spring just short of
/// swinging past would bring it, the quicker the sooner: where it is after a while. Nothing eased
/// this way starts or stops with a jolt, whatever it was doing.
export function settled(from: number, speed: number, to: number, quick: number, t: number): number {
  const off = from - to;
  return to + (off + (speed + quick * off) * t) * Math.exp(-quick * t);
}

/// The same for a spring that swings past and comes back, the less damped the further past.
export function sprung(from: number, speed: number, to: number, quick: number, damped: number, t: number): number {
  const off = from - to;
  const turns = quick * Math.sqrt(1 - damped * damped);
  return to + Math.exp(-damped * quick * t) * (off * Math.cos(turns * t) + ((speed + damped * quick * off) / turns) * Math.sin(turns * t));
}
