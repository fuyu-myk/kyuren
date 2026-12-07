/// A rectangle in the window's points, from its top left.
export type Rect = { x: number; y: number; width: number; height: number };

const SHARE = 0.42;
const SHORTEST = 240;
const TALLEST = 520;
const MARGIN = 12;

/// Where she stands when she is not going anywhere: the bottom right of the part of the screen
/// clear of the menu bar and the Dock, her feet on its edge.
export function restingRect(clear: Rect, aspect: number): Rect {
  const height = Math.min(TALLEST, Math.max(SHORTEST, clear.height * SHARE));
  const width = height * aspect;
  return { x: clear.x + clear.width - width - MARGIN, y: clear.y + clear.height - height, width, height };
}
