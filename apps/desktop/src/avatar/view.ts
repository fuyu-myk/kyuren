/// How far she reaches as she stands, in the model's own units: her sides from the line she stands
/// on and the top of her head from her soles.
export type Span = { left: number; right: number; top: number };

/// The part of her world the canvas shows, centred on where she stands.
export type View = { width: number; height: number };

/// Hair and skirts settle closer in than they swing as she moves: long twin tails were measured
/// reaching a tenth further out moving than at rest.
const SWING = 1.2;
const HEADROOM = 1.04;

export function viewOf(span: Span): View {
  const side = Math.max(Math.abs(span.left), Math.abs(span.right));
  return { width: 2 * side * SWING, height: span.top * HEADROOM };
}
