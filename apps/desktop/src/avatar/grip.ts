import type { Object3D } from "three";
import type { Placement } from "@/avatar/placement";
import type { Rig } from "@/avatar/rig";
import { worldOf } from "./view.ts";

/// How far she was last moved to keep her hand where it holds, and how fast that was changing, in
/// her world.
export type Moved = { x: number; y: number; vx: number; vy: number };
export const UNMOVED: Moved = { x: 0, y: 0, vx: 0, vy: 0 };

/// Let go, she drifts back to where she would have been this quickly, as a spring just short of
/// swinging past would bring her, going on at first as she was going, so her flight starts with
/// neither a jump nor a jolt.
const EASES = 12;

/// Her hand is kept on what she holds by moving all of her, once she is posed: where it comes to
/// depends on her shoulder, her elbow and the curve of her back, which are free to move as she
/// hangs. The firmer her hold the more wholly it is kept there.
export function gripped(was: Moved, mesh: Object3D, rig: Rig, at: Placement, scale: number, dt: number): Moved {
  const hand = at.holds ? rig.hand(at.holds.left) : null;
  const step = Math.max(0, dt);
  const moved = at.holds && hand ? gripping(was, worldOf(at.holds.at, scale), hand, at.holds.firm, step) : eased(was, step);
  mesh.position.x += moved.x;
  mesh.position.y += moved.y;
  return moved;
}

function gripping(was: Moved, want: { x: number; y: number }, hand: { x: number; y: number }, firm: number, dt: number): Moved {
  const x = (want.x - hand.x) * firm;
  const y = (want.y - hand.y) * firm;
  return dt > 0 ? { x, y, vx: (x - was.x) / dt, vy: (y - was.y) / dt } : { x, y, vx: was.vx, vy: was.vy };
}

function eased(was: Moved, dt: number): Moved {
  const kept = Math.exp(-EASES * dt);
  const [pushX, pushY] = [was.vx + EASES * was.x, was.vy + EASES * was.y];
  return { x: (was.x + pushX * dt) * kept, y: (was.y + pushY * dt) * kept, vx: (was.vx - EASES * pushX * dt) * kept, vy: (was.vy - EASES * pushY * dt) * kept };
}
