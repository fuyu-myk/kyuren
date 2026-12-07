import { STILL, sided, type Arm, type Body } from "./body.ts";
import { axis, easeInOut, feetOf, GRAVITY, middleOf, smooth, thrown, type Point } from "./flight.ts";

export type { Point } from "./flight.ts";

/// Where she is at a moment, in points from the screen's top left: her feet, how far she leans
/// clockwise from upright, how far she has turned to face the screen's right, how she holds
/// herself, whether her feet are on the ground, and whether she needs the whole screen to move over
/// or only the frame she rests in.
export type Placement = { x: number; y: number; tilt: number; turn: number; body: Body; standing: boolean; whole: boolean };

/// The screen she moves over: its size, where her feet rest, how tall she stands, and where her left
/// hand is when held straight up, from her feet, toward her left and upward.
export type Screen = { width: number; height: number; rest: Point; tall: number; hand: Point };

/// The middle of the island's bottom edge, which she hangs from to pull it open.
export type Edge = { x: number; bottom: number };

export const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type Corner = (typeof CORNERS)[number];

const EMERGE = 0.2;
const HOLD = 0.3;
const DIP = 0.1;
const PEEK = EMERGE + HOLD + DIP;
const LEAP = 0.55;
/// When she has hold of the island and pulls it, counted from the summons.
export const PULL_AT = PEEK + LEAP;
/// Hanging by one hand she swings to and fro in this long, at first this far to each side, the
/// swing dying away over about this long.
const SWING = 1.3;
const SWUNG = 0.42;
const DAMPING = 1.8;
/// Her knees come up as her weight comes onto her arm, and her legs kick as she dangles.
const CATCH = 0.12;
const KICK = 0.8;
const DROP = 0.6;
const LAND = 0.6;
const SINK = 0.16;
/// Her weight is about at her hips, this far up her.
const HIPS = 0.55;

/// Head and shoulders, leaning in from the corner, a third of her height along the edge from it so
/// a screen's rounded corner does not hide her.
const SHOWN = 0.34;
const LEAN = 0.6;
const INSET = 0.3;

const GRIP: Arm = { raise: 1, swing: 0, bend: 0 };

export function cornerOf(chance: number): Corner {
  return CORNERS[Math.min(CORNERS.length - 1, Math.max(0, Math.floor(chance * CORNERS.length)))] ?? "bottom-right";
}

export function resting(screen: Screen): Placement {
  return { ...screen.rest, tilt: 0, turn: 0, body: STILL, standing: true, whole: false };
}

const overshoot = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

function baseOf(corner: Corner, screen: Screen): Point {
  const left = corner.endsWith("left");
  return { x: left ? screen.tall * INSET : screen.width - screen.tall * INSET, y: corner.startsWith("top") ? 0 : screen.height };
}

function peekAt(corner: Corner, screen: Screen, shown: number, wobble: number): Placement {
  const base = baseOf(corner, screen);
  const lean = corner.startsWith("top") ? Math.PI - LEAN : LEAN;
  const tilt = (corner.endsWith("left") ? lean : -lean) + wobble;
  const up = axis(tilt);
  const hidden = (1 - shown) * screen.tall;
  return { x: base.x - up.x * hidden, y: base.y - up.y * hidden, tilt, turn: 0, body: STILL, standing: false, whole: true };
}

function peeking(t: number, corner: Corner, screen: Screen): Placement {
  if (t < EMERGE) return peekAt(corner, screen, SHOWN * overshoot(t / EMERGE), 0);
  if (t < EMERGE + HOLD) return peekAt(corner, screen, SHOWN, 0.07 * Math.sin((2 * Math.PI * (t - EMERGE)) / HOLD));
  return peekAt(corner, screen, SHOWN - 0.05 * easeInOut((t - EMERGE - HOLD) / DIP), 0);
}

/// The way she goes for the island: which way she is going (1 to the right), the hand she reaches
/// with, how she hangs from it at rest, and how long she hangs. She lets go swinging toward where
/// she rests, so she hangs for a whole swing if she arrives going that way and half of one if not.
type Path = { corner: Corner; across: number; hand: Point; poise: number; hang: number };

function pathOf(corner: Corner, screen: Screen, edge: Edge): Path {
  const across = Math.sign(edge.x - baseOf(corner, screen).x) || 1;
  const toward = Math.sign(screen.rest.x - edge.x) || across;
  const hand = { x: across * screen.hand.x, y: screen.hand.y };
  const poise = -Math.atan2(hand.x, hand.y - HIPS * screen.tall);
  return { corner, across, hand, poise, hang: across === toward ? SWING : SWING / 2 };
}

/// How long she takes from the summons to standing where she rests.
export function entranceLength(corner: Corner, screen: Screen, edge: Edge): number {
  return PULL_AT + pathOf(corner, screen, edge).hang + DROP + LAND;
}

/// Her feet, hanging by a hand held at a point and leaning by a tilt.
function hungFrom(held: Point, hand: Point, tilt: number): Point {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return { x: held.x - hand.x * c - hand.y * s, y: held.y - hand.x * s + hand.y * c };
}

/// Swinging on, the way she was going when she caught hold, about where her weight hangs below her hand.
function swingOf(h: number, path: Path): number {
  return path.poise - path.across * SWUNG * Math.exp(-h / DAMPING) * Math.sin((2 * Math.PI * h) / SWING);
}

function leaping(s: number, path: Path, screen: Screen, edge: Edge): Placement {
  const from = peeking(PEEK, path.corner, screen);
  const caught = hungFrom({ x: edge.x, y: edge.bottom }, path.hand, path.poise);
  const start = middleOf(from, from.tilt, screen.tall);
  const end = middleOf(caught, path.poise, screen.tall);
  // Out of a top corner she pushes herself down rather than jumping, so she is never up out of sight.
  const fall = end.y - start.y;
  const gravity = fall > 0 ? Math.min(GRAVITY * screen.tall, fall / (LEAP * LEAP)) : GRAVITY * screen.tall;
  const middle = thrown(start, end, LEAP, gravity, s * LEAP);
  const tilt = from.tilt + (path.poise - from.tilt) * easeInOut(s);
  const reaching = smooth(0.15, 0.8, s);
  const arch = Math.sin(Math.PI * s);
  const body: Body = {
    ...STILL,
    tuck: 0.75 * Math.sin(Math.PI * smooth(0, 0.85, s)),
    kick: 0.5 * arch,
    ...sided(path.across, { raise: reaching, swing: 0, bend: 0.5 * Math.sin(Math.PI * reaching) }, { raise: 0.15 * s + 0.35 * arch, swing: -0.4 * arch, bend: 0.3 * s }),
  };
  return { ...feetOf(middle, tilt, screen.tall), tilt, turn: path.across * 0.45 * arch, body, standing: false, whole: true };
}

/// Hanging, she swings about her hand, which stays on the edge wherever the edge has got to.
function hanging(h: number, path: Path, edge: Edge): Placement {
  const tilt = swingOf(h, path);
  const turning = (swingOf(h + 0.01, path) - swingOf(h - 0.01, path)) / 0.02;
  const letting = smooth(path.hang - 0.3, path.hang, h);
  const jolt = (h / CATCH) * Math.exp(1 - h / CATCH) * (1 - letting);
  const body: Body = {
    ...STILL,
    tuck: 0.4 * jolt + 0.15 * smooth(0, 0.3, h) * (1 - letting) + 0.3 * letting,
    kick: 0.75 * Math.sin((2 * Math.PI * h) / KICK) * smooth(0, 0.3, h) * (1 - letting),
    trail: 0.25 * turning * smooth(0, 0.15, h) * (1 - letting),
    ...sided(path.across, GRIP, { raise: 0.15, swing: 0.12 * Math.sin((2 * Math.PI * h) / SWING), bend: 0.3 }),
  };
  return { ...hungFrom({ x: edge.x, y: edge.bottom }, path.hand, tilt), tilt, turn: 0, body, standing: false, whole: true };
}

/// Let go at the bottom of a swing, she flies down to where she rests, drawing her knees up and
/// then reaching her feet down for the ground.
function dropping(d: number, path: Path, screen: Screen, edge: Edge): Placement {
  const s = d / DROP;
  const end = hanging(path.hang, path, edge);
  const from = middleOf(end, end.tilt, screen.tall);
  const to = middleOf(screen.rest, 0, screen.tall);
  const middle = thrown(from, to, DROP, GRAVITY * screen.tall, d);
  const tilt = end.tilt * (1 - easeInOut(smooth(0, 0.8, s)));
  const toward = Math.sign(to.x - from.x) || 1;
  const body: Body = {
    ...STILL,
    tuck: (0.3 + 0.35 * Math.sin(Math.PI * Math.min(1, s / 0.7))) * (1 - smooth(0.4, 0.85, s)),
    ...sided(
      path.across,
      { raise: 1 - 0.85 * smooth(0, 0.5, s), swing: 0, bend: 0.3 * smooth(0, 0.5, s) },
      { raise: 0.15 + 0.3 * Math.sin(Math.PI * s), swing: 0, bend: 0.3 },
    ),
  };
  return { ...feetOf(middle, tilt, screen.tall), tilt, turn: toward * 0.4 * Math.sin(Math.PI * s), body, standing: false, whole: true };
}

/// Landing, her knees give and she rises again.
function landing(l: number, screen: Screen): Placement {
  const sink = (l / SINK) * Math.exp(1 - l / SINK) * (1 - smooth(0.6 * LAND, LAND, l));
  const easing = 1 - smooth(0, LAND, l);
  const arm: Arm = { raise: 0.15 * easing, swing: 0, bend: 0.3 * easing };
  const body: Body = { ...STILL, crouch: sink, bow: 0.5 * sink, left: arm, right: arm };
  return { ...screen.rest, tilt: 0, turn: 0, body, standing: true, whole: true };
}

/// Where she is a time after the summons: out of a corner, leaping for the island to catch its edge
/// by one hand and pull it open with her weight, dangling, and letting go to land where she rests.
/// The island's edge is where it has got to as she hangs from it.
export function entering(t: number, corner: Corner, screen: Screen, edge: Edge): Placement {
  if (t < PEEK) return peeking(t, corner, screen);
  const path = pathOf(corner, screen, edge);
  if (t < PULL_AT) return leaping((t - PEEK) / LEAP, path, screen, edge);
  const h = t - PULL_AT;
  if (h < path.hang) return hanging(h, path, edge);
  const d = h - path.hang;
  if (d < DROP) return dropping(d, path, screen, edge);
  const l = d - DROP;
  if (l < LAND) return landing(l, screen);
  return resting(screen);
}
