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

export function feetOf(middle: Point, tilt: number, tall: number): Point {
  const up = axis(tilt);
  return { x: middle.x - (up.x * tall) / 2, y: middle.y - (up.y * tall) / 2 };
}

/// Thrown from one point so as to come down on another a time later, under a gravity: where it is
/// after a while.
export function thrown(from: Point, to: Point, length: number, gravity: number, t: number): Point {
  const rise = (to.y - from.y - (gravity * length * length) / 2) / length;
  return { x: from.x + ((to.x - from.x) * t) / length, y: from.y + rise * t + (gravity * t * t) / 2 };
}
