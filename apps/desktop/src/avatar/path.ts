import { axis, GRAVITY, HIPS, hipsOf, type Point } from "./flight.ts";
import type { Edge, Screen } from "./placement.ts";
import { BEHIND, swingOf, type Swing } from "./swing.ts";

export const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type Corner = (typeof CORNERS)[number];

/// Head and shoulders, leaning in from the corner, a third of her height along the edge from it so
/// a screen's rounded corner does not hide her, and drawn back this much of her height before she
/// springs.
export const SHOWN = 0.34;
export const DRAWN = 0.07;
const LEAN = 0.6;
const INSET = 0.3;
/// She springs out of the corner in this long, gathering the speed she leaps with, and is in the
/// air this long.
export const SPRING = 0.08;
export const LEAP = 0.55;

export function cornerOf(chance: number): Corner {
  return CORNERS[Math.min(CORNERS.length - 1, Math.max(0, Math.floor(chance * CORNERS.length)))] ?? "bottom-right";
}

function baseOf(corner: Corner, screen: Screen): Point {
  const left = corner.endsWith("left");
  return { x: left ? screen.tall * INSET : screen.width - screen.tall * INSET, y: corner.startsWith("top") ? 0 : screen.height };
}

/// Her feet and how she leans with so much of her showing out of a corner.
export function peekAt(corner: Corner, screen: Screen, shown: number, wobble = 0): Point & { tilt: number } {
  const base = baseOf(corner, screen);
  const lean = corner.startsWith("top") ? Math.PI - LEAN : LEAN;
  const tilt = (corner.endsWith("left") ? lean : -lean) + wobble;
  const up = axis(tilt);
  const hidden = (1 - shown) * screen.tall;
  return { x: base.x - up.x * hidden, y: base.y - up.y * hidden, tilt };
}

/// Her feet, hanging by a hand held at a point and leaning by a tilt.
export function hungFrom(held: Point, hand: Point, tilt: number): Point {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return { x: held.x - hand.x * c - hand.y * s, y: held.y - hand.x * s + hand.y * c };
}

/// Where her hand is, held straight up, standing on her feet and leaning by a tilt.
export function handOf(feet: Point, hand: Point, tilt: number): Point {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return { x: feet.x + hand.x * c + hand.y * s, y: feet.y + hand.x * s - hand.y * c };
}

/// The leap from the corner to the island's edge: her hips as she is drawn back in the corner, how
/// fast they are going as she leaves it and where they are by then, the weight she flies under,
/// and where they are and how she leans as she catches hold.
export type Leap = { from: Point; speed: Point; start: Point; gravity: number; end: Point; leaning: number; lands: number };

/// She gathers her speed over the spring out of the corner, so the leap starts as fast as the
/// spring ends and neither jolts into the other. Told how fast she is to be coming down as she
/// catches hold, in points a second, she flies under the weight that brings her to it so.
function leapOf(corner: Corner, across: number, hand: Point, poise: number, screen: Screen, edge: Edge, landing?: number): Leap {
  const drawn = peekAt(corner, screen, SHOWN - DRAWN);
  const from = hipsOf(drawn, drawn.tilt, screen.tall);
  const lands = poise + across * BEHIND;
  const end = hipsOf(hungFrom({ x: edge.x, y: edge.bottom }, hand, lands), lands, screen.tall);
  // Out of a top corner she pushes herself down rather than jumping, so she is never up out of
  // sight. Out of a bottom one she is at the top of her leap as she catches hold, however far up
  // that is, so she is not still going up past her own hand.
  const fall = end.y - from.y;
  const weight = GRAVITY * screen.tall;
  const shared = 1 + SPRING / (2 * LEAP);
  const own = fall > 0 ? Math.min(weight, fall / (LEAP * LEAP)) : Math.max(weight, -fall / (LEAP * LEAP * (shared - 0.5)));
  const gravity = landing === undefined ? own : (landing * LEAP * shared - fall) / (LEAP * LEAP * (shared - 0.5));
  const speed = { x: (end.x - from.x) / LEAP / shared, y: ((end.y - from.y) / LEAP - (gravity * LEAP) / 2) / shared };
  return { from, speed, start: { x: from.x + (speed.x * SPRING) / 2, y: from.y + (speed.y * SPRING) / 2 }, gravity, end, leaning: drawn.tilt, lands };
}

/// The way she goes for the island: the corner she comes from, which way she is going (1 to the
/// right) and which way she will go on to where she rests, the hand she reaches with, how she
/// hangs from it at rest and how far below it her weight is, the leap that takes her to it, the
/// swing it carries her into, and how fast she comes up under her hand as she catches hold, or
/// drops away below it, which her arm gives to.
export type Path = { corner: Corner; across: number; toward: number; hand: Point; poise: number; reach: number; leap: Leap; swing: Swing; rising: number };

export function pathOf(corner: Corner, screen: Screen, edge: Edge): Path {
  const across = Math.sign(edge.x - baseOf(corner, screen).x) || 1;
  const toward = Math.sign(screen.rest.x - edge.x) || across;
  const hand = { x: across * screen.hand.x, y: screen.hand.y };
  const below = hand.y - HIPS * screen.tall;
  const poise = -Math.atan2(hand.x, below);
  const reach = Math.max(1, Math.hypot(hand.x, below));
  // The swing she is carried into must not change as the island opens under her hand, so it is
  // worked out for the edge at the top of the screen, and wherever the edge is she comes to it
  // as fast as that.
  const caught = leapOf(corner, across, hand, poise, screen, { x: edge.x, bottom: 0 });
  const forward = across * caught.speed.x;
  const down = caught.speed.y + caught.gravity * LEAP;
  const leap = leapOf(corner, across, hand, poise, screen, edge, down);
  const around = forward * Math.cos(BEHIND) + down * Math.sin(BEHIND);
  const rising = forward * Math.sin(BEHIND) - down * Math.cos(BEHIND);
  return { corner, across, toward, hand, poise, reach, leap, swing: swingOf(Math.max(0, around) / reach, toward * across), rising };
}
