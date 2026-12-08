import { clamp } from "./flight.ts";

/// Hanging by one hand she swings to and fro in this long.
const SWING = 1.3;
const TURNS = (2 * Math.PI) / SWING;
/// She catches hold with her hips this far behind her hand, in radians about it, and swings at
/// least and at most this far to each side however fast she came.
export const BEHIND = 0.4;
const LEAST = 0.6;
const MOST = 0.9;
/// She lets go this far past hanging straight, on the way up toward where she rests.
export const LETS_GO = 0.45;
/// Arriving faster or slower than her swing carries her, the rest is taken up in her shoulder
/// within this long, so she is not stopped short as she catches hold.
const SOAKS = 0.45;

/// A swing by one hand: how far to each side, how far into it she caught hold, whether it first
/// carries her toward where she rests (1) or away (-1), when she last passes under her hand going
/// toward it, and how much faster she arrived than it carries her, in radians a second.
export type Swing = { wide: number; caught: number; first: number; under: number; spare: number };

/// The swing she is carried into by how fast she arrives, in radians a second about her hand: the
/// faster the wider, since it is her own speed that swings her. Arriving toward where she rests
/// she swings out, back, and through again; arriving away from it, out and back.
export function swingOf(arriving: number, first: number): Swing {
  const wide = Math.min(MOST, Math.max(LEAST, Math.hypot(BEHIND, arriving / TURNS)));
  const caught = Math.asin(BEHIND / wide);
  const spare = arriving - wide * TURNS * Math.cos(caught);
  return { wide, caught, first, under: (caught + (first > 0 ? 2 : 1) * Math.PI) / TURNS, spare };
}

/// How fast she swings as she passes under her hand, in radians a second.
export function fastest(swing: Swing): number {
  return swing.wide * TURNS;
}

/// From passing under her hand she is flung on rather than slowing as a weight would, to let go at
/// a speed: how long that takes.
function flingOf(swing: Swing, fling: number): number {
  return (2 * LETS_GO) / (fastest(swing) + Math.max(0, fling));
}

export function hangOf(swing: Swing, fling: number): number {
  return swing.under + flingOf(swing, fling);
}

/// How far toward where she rests she has swung past hanging straight, in radians, and how fast,
/// a while after catching hold: freely until she last passes under her hand, then flung on to let
/// go as fast as told, so nothing jolts as her swing becomes her flight.
export function swungAt(swing: Swing, fling: number, h: number): { far: number; rate: number } {
  if (h <= swing.under) {
    const angle = TURNS * h - swing.caught;
    const left = Math.max(0, 1 - h / SOAKS);
    return {
      far: swing.first * (swing.wide * Math.sin(angle) + swing.spare * h * left ** 3),
      rate: swing.first * (swing.wide * TURNS * Math.cos(angle) + swing.spare * left * left * (1 - (4 * h) / SOAKS)),
    };
  }
  const from = fastest(swing);
  const to = Math.max(0, fling);
  const length = flingOf(swing, fling);
  const x = clamp((h - swing.under) / length);
  return {
    far: length * from * (x * x * x - 2 * x * x + x) + LETS_GO * (3 * x * x - 2 * x * x * x) + length * to * (x * x * x - x * x),
    rate: from * (3 * x * x - 4 * x + 1) + (LETS_GO / length) * (6 * x - 6 * x * x) + to * (3 * x * x - 2 * x),
  };
}
