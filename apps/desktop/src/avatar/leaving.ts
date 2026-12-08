import { LEVEL, LIMP, mixBody, STILL, sided, type Arm, type Body } from "./body.ts";
import { mixFace, PLAIN, type Face } from "./face.ts";
import { easeInOut, feetBelow, GRAVITY, HIPS, hipsOf, middleOf, settled, SINKS, smooth } from "./flight.ts";
import type { Placement, Screen } from "./placement.ts";

/// Standing, she first glances the way she will go and sinks with her arms swung back, this long,
/// then pushes off, her feet still on the ground as her legs straighten, this long.
const READY = 0.3;
const PUSH = 0.1;
/// Her arms are all the way up this long after she begins to throw them.
const THROWN = PUSH + 0.16;
/// She jumps this high, in her heights, and goes sideways at least this fast, in her heights a
/// second, so she is out of sight soon after she leaves the ground and not long after.
const LIFT = 0.8;
const SPEED = 1.6;
const SHORTEST = 0.45;
const LONGEST = 0.8;
/// Beyond the side by this many of her heights, nothing of her shows, hair and raised arms included.
const OFF = 0.7;
/// Facing the way she jumps, and leaning into it.
const FACING = 0.55;
const INTO = 0.35;
/// She sinks this deep, and leans away this much, in radians, before she goes.
const DEEP = 0.9;
const AWAY = 0.05;

const BACK: Arm = { ...LIMP, raise: 0.1, swing: -0.7, bend: 0.2 };
/// Smiling as she gets ready, and winking as she goes.
const READIED: Face = { ...PLAIN, smile: 0.7 };
const WINKING: Face = { ...PLAIN, smile: 0.9, wink: 1, open: 0.25 };

/// Sunk, her arms back, the one on the side she goes a little less so.
function crouched(away: number): Body {
  return { ...STILL, crouch: DEEP, bow: 0.35, apart: 0.15, twist: away * 0.1, ...sided(away, { ...BACK, swing: -0.55, raise: 0.16 }, BACK) };
}

/// Her arms are thrown forward and up from the moment she pushes, ahead of her legs, the one on the
/// side she goes the higher.
function armsUp(since: number, away: number): Pick<Body, "left" | "right"> {
  const up = smooth(0, THROWN, since);
  return sided(away, { ...BACK, swing: -0.55 + 2.85 * up, raise: 0.16 + 0.1 * up, flex: -0.3 * up }, { ...BACK, swing: -0.7 + 2.7 * up, flex: -0.2 * up });
}

/// She glances the way she will go, eyes first, then turns and sinks, leaning back from it a
/// little before she comes forward into the push.
function readying(k: number, from: Placement, away: number): Placement {
  const sunk = easeInOut(smooth(0.2, 1, k));
  const turned = easeInOut(smooth(0.15, 1, k));
  const turn = from.turn + (away * FACING - from.turn) * turned;
  const head = { ...LEVEL, turn: away * 0.3 * smooth(0.05, 0.4, k) * (1 - 0.6 * turned), nod: 0.12 * sunk };
  const eyes = { nod: 0, turn: away * 0.18 * smooth(0, 0.25, k) * (1 - smooth(0.5, 1, k)) };
  const body = { ...mixBody(from.body, crouched(away), sunk), head, eyes };
  return { ...from, tilt: from.tilt - away * AWAY * Math.sin(Math.PI * k) ** 2, turn, body, face: mixFace(from.face, READIED, sunk), standing: true, whole: true, holds: null };
}

/// What a push must do for her hips to leave the ground going as her flight begins: how far over
/// she tips, in radians, how fast she is tipping by the end, in radians a second, and how fast
/// her legs are straightening by then, in points a second.
type Push = { tips: number; tipping: number; straightening: number };

/// Her hips go round her feet as she tips and out along her legs as they straighten, and how far
/// she has tipped by the end decides how the speed she needs, across and up, divides between the
/// two; a few guesses settle it.
function pushOf(lean: number, across: number, up: number, tall: number): Push {
  const reach = HIPS * Math.max(1, tall);
  const half = PUSH / (2 * reach);
  const along = (round: number) => across * Math.sin(lean + half * round) + up * Math.cos(lean + half * round);
  const round = [0, 1, 2].reduce((guess) => guess + (across * Math.cos(lean + half * guess) - up * Math.sin(lean + half * guess) - guess) / (1 + half * along(guess)), 0);
  return { tips: half * round, tipping: round / reach, straightening: along(round) };
}

/// Pushing off, her feet stay where they stand as her legs straighten and she comes up onto her
/// toes, her hips gathering the speed she leaves the ground with, upward and into the jump.
function pushing(p: number, from: Placement, away: number, push: Push, tall: number): Placement {
  const ready = readying(1, from, away);
  const gone = p * p;
  const quicker = (push.straightening * PUSH) / (SINKS * Math.max(1, tall)) - 2 * DEEP;
  const body: Body = {
    ...ready.body,
    crouch: DEEP * (1 - gone) + quicker * gone * (1 - p),
    toes: smooth(0, 1, p),
    bow: 0.35 - 0.3 * gone,
    apart: 0.15,
    head: { ...LEVEL, turn: ready.body.head.turn * (1 - gone), nod: 0.12 * (1 - gone) },
    ...armsUp(p * PUSH, away),
  };
  return { ...ready, tilt: from.tilt + push.tips * gone, body };
}

/// In the air: toes pointed as her feet leave, knees drawn up, her legs scissoring once, her arms
/// on up over her head from when she began to throw them, and her face turned back to whoever she
/// leaves.
function airborne(f: number, away: number, throwing: number): Body {
  return {
    ...STILL,
    toes: 1,
    bow: 0.05 - 0.15 * smooth(0, 0.2, f),
    tuck: 0.6 * smooth(0.08, 0.3, f),
    kick: 0.45 * Math.sin(2 * Math.PI * smooth(0.05, 0.5, f)),
    apart: 0.15 + 0.1 * smooth(0.05, 0.3, f),
    twist: away * 0.1,
    head: { nod: -0.1 * smooth(0, 0.2, f), turn: -away * 0.35 * smooth(0, 0.18, f), tilt: away * 0.12 * smooth(0, 0.18, f) },
    eyes: { nod: 0, turn: -away * 0.12 * smooth(0, 0.15, f) },
    ...armsUp(throwing, away),
  };
}

/// Where she is a time after the summons ended, jumping off the nearer side of the screen from
/// wherever she was: from her feet if she was standing, at once if not. Nowhere once she is gone.
export function leaving(t: number, from: Placement, screen: Screen): Placement | null {
  const away = middleOf(from, from.tilt, screen.tall).x < screen.width / 2 ? -1 : 1;
  const end = away < 0 ? -OFF * screen.tall : screen.width + OFF * screen.tall;
  const span = Math.abs(end - middleOf(from, from.tilt, screen.tall).x);
  const length = Math.min(LONGEST, Math.max(SHORTEST, span / (SPEED * screen.tall)));
  const sideways = Number.isFinite(length) ? span / length / Math.max(1, screen.tall) : 0;
  const gravity = GRAVITY * screen.tall;
  const rise = Math.sqrt(2 * gravity * LIFT * screen.tall);
  const across = away * sideways * screen.tall;
  const push = pushOf(from.tilt, across, rise, screen.tall);
  if (from.standing && t < READY) return readying(t / READY, from, away);
  if (from.standing && t < READY + PUSH) return pushing((t - READY) / PUSH, from, away, push, screen.tall);
  const f = from.standing ? t - READY - PUSH : t;
  // Written so a length that cannot be worked out ends her going rather than never.
  if (!(f < length)) return null;

  const launch = from.standing ? pushing(1, from, away, push, screen.tall) : from;
  const start = hipsOf(launch, launch.tilt, screen.tall);
  const hips = { x: start.x + across * f, y: start.y - rise * f + (gravity * f * f) / 2 };
  const tilt = settled(launch.tilt, from.standing ? push.tipping : 0, away * INTO, 6, f);
  const turn = launch.turn + (away * FACING - launch.turn) * smooth(0, 0.2, f);
  const body = from.standing ? airborne(f, away, PUSH + f) : mixBody(from.body, airborne(f, away, THROWN), smooth(0, 0.25, f));
  const face = mixFace(launch.face, WINKING, smooth(0, 0.15, f));
  return { ...feetBelow(hips, tilt, screen.tall), tilt, turn, body, face, standing: false, whole: true, holds: null };
}
