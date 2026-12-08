import type { Eyes, Head } from "./body.ts";
import { axis, type Point } from "./flight.ts";

/// She faces out of the screen, so she looks at something on it with a glance that way and never
/// a turn right round: her head turns, nods and tips at most this far toward it, in radians, and
/// her eyes go further in their sockets than her head does, and sooner.
const TURN = 0.55;
const NOD = 0.35;
const TIP = 0.12;
const EYES_TURN = 0.2;
const EYES_NOD = 0.12;
/// Her eyes are this far up her.
const EYE_LINE = 0.9;

/// Her head and eyes turned toward a point on the screen from where she stands, leaning and turned
/// as she is, as much as told from not at all (0) to wholly (1). Turned that way already, her body
/// leaves her head less to turn.
export function looking(at: { x: number; y: number; tilt: number; turn: number }, tall: number, point: Point, much = 1): { head: Head; eyes: Eyes } {
  const up = axis(at.tilt);
  const dx = point.x - (at.x + up.x * tall * EYE_LINE);
  const dy = point.y - (at.y + up.y * tall * EYE_LINE);
  const far = Math.hypot(dx, dy) || 1;
  const beside = (dx * -up.y + dy * up.x) / far;
  const above = (dx * up.x + dy * up.y) / far;
  const turn = Math.max(-TURN, Math.min(TURN, TURN * beside - at.turn));
  return {
    head: { nod: -NOD * above * much, turn: turn * much, tilt: TIP * beside * much },
    eyes: { nod: -EYES_NOD * above * much, turn: EYES_TURN * beside * much },
  };
}
