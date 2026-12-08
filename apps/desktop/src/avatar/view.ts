/// How far she reaches as she stands, in the model's own units: her sides from the line she stands
/// on and the top of her head from her soles.
export type Span = { left: number; right: number; top: number };

/// The part of her world the canvas shows, centred on where she stands.
export type View = { width: number; height: number };

/// Hair and skirts swing out past where they hang: long twin tails were measured reaching over a
/// third further out than they hang as her head turns and nods.
const SWING = 1.5;
const HEADROOM = 1.04;

export function viewOf(span: Span): View {
  const side = Math.max(Math.abs(span.left), Math.abs(span.right));
  return { width: 2 * side * SWING, height: span.top * HEADROOM };
}

type Rect = { x: number; y: number; width: number; height: number };

/// Her feet stand a little above the frame's bottom edge, so her soles are not cut.
const FLOOR = 0.01;

/// Her world is the model's own units, its y upward, laid over the screen at a scale in points per
/// unit with the screen's top left at its origin.
export function worldOf(point: { x: number; y: number }, scale: number): { x: number; y: number } {
  return { x: point.x / scale, y: -point.y / scale };
}

/// What a camera shows of her world through a frame on the screen.
export function frustumOf(rect: Rect, scale: number): { left: number; right: number; top: number; bottom: number } {
  return { left: rect.x / scale, right: (rect.x + rect.width) / scale, top: -rect.y / scale, bottom: -(rect.y + rect.height) / scale };
}

export function restingFeet(rect: Rect): { x: number; y: number } {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height * (1 - FLOOR) };
}
