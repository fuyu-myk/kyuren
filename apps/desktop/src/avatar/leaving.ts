import { LIMP, mixBody, STILL, type Arm, type Body } from "./body.ts";
import type { Placement, Screen } from "./entrance.ts";
import { mixFace, PLAIN, type Face } from "./face.ts";
import { easeInOut, feetOf, GRAVITY, middleOf, smooth } from "./flight.ts";

/// Standing, she first crouches with her arms swung back, this long.
const CROUCH = 0.24;
/// She jumps this high, in her heights, and goes sideways at least this fast, in her heights a
/// second, so she is out of sight soon after she leaves the ground and not long after.
const LIFT = 1;
const SPEED = 1.6;
const SHORTEST = 0.45;
const LONGEST = 0.8;
/// Beyond the side by this many of her heights, nothing of her shows, hair and raised arms included.
const OFF = 0.7;
/// Facing the way she jumps, and leaning into it.
const FACING = 0.55;
const INTO = 0.3;
/// Her legs straighten under her as she pushes off.
const PUSH = 0.12;

const BACK: Arm = { ...LIMP, raise: 0.1, swing: -0.7, bend: 0.2 };
const CROUCHED: Body = { ...STILL, crouch: 0.5, bow: 0.35, apart: 0.15, left: BACK, right: BACK };
/// Smiling as she gets ready, and winking as she goes.
const READY: Face = { ...PLAIN, smile: 0.7 };
const WINKING: Face = { ...PLAIN, smile: 0.9, wink: 1, open: 0.25 };

function crouching(k: number, from: Placement, away: number): Placement {
  const e = easeInOut(k);
  const turn = from.turn + (away * FACING - from.turn) * e;
  return { ...from, turn, body: mixBody(from.body, CROUCHED, e), face: mixFace(from.face, READY, e), standing: true, whole: true };
}

/// In the air: legs straightening as she pushes off, arms thrown forward and up, knees drawn up,
/// her legs scissoring once.
function airborne(f: number): Body {
  const up: Arm = { ...LIMP, raise: 0.1, swing: -0.7 + 2.9 * smooth(0, 0.3, f), bend: 0.2 };
  return {
    ...STILL,
    crouch: 0.5 * (1 - smooth(0, PUSH, f)),
    bow: 0.35 - 0.45 * smooth(0, 0.2, f),
    tuck: 0.6 * smooth(0.1, 0.3, f),
    kick: 0.45 * Math.sin(2 * Math.PI * smooth(0.05, 0.5, f)),
    apart: 0.15 + 0.1 * smooth(0.05, 0.3, f),
    left: up,
    right: up,
  };
}

/// Where she is a time after the summons ended, jumping off the nearer side of the screen from
/// wherever she was: from her feet if she was standing, at once if not. Nowhere once she is gone.
export function leaving(t: number, from: Placement, screen: Screen): Placement | null {
  const start = middleOf(from, from.tilt, screen.tall);
  const away = start.x < screen.width / 2 ? -1 : 1;
  const crouch = from.standing ? CROUCH : 0;
  if (t < crouch) return crouching(t / crouch, from, away);
  const f = t - crouch;
  const end = away < 0 ? -OFF * screen.tall : screen.width + OFF * screen.tall;
  const length = Math.min(LONGEST, Math.max(SHORTEST, Math.abs(end - start.x) / (SPEED * screen.tall)));
  // Written so a length that cannot be worked out ends her going rather than never.
  if (!(f < length)) return null;

  const gravity = GRAVITY * screen.tall;
  const rise = Math.sqrt(2 * gravity * LIFT * screen.tall);
  const middle = { x: start.x + ((end - start.x) * f) / length, y: start.y - rise * f + (gravity * f * f) / 2 };
  const launch = from.standing ? crouching(1, from, away) : from;
  const turning = smooth(0, 0.2, f);
  const tilt = launch.tilt + (away * INTO - launch.tilt) * easeInOut(smooth(0, 0.3, f));
  const body = from.standing ? airborne(f) : mixBody(from.body, airborne(f), smooth(0, 0.15, f));
  const face = mixFace(launch.face, WINKING, smooth(0, 0.15, f));
  return { ...feetOf(middle, tilt, screen.tall), tilt, turn: launch.turn + (away * FACING - launch.turn) * turning, body, face, standing: false, whole: true };
}
