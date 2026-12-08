import { LIMP, mixBody, STILL, sided, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { CURIOUS, INTENT } from "./faces.ts";
import { easeInOut, feetBelow, smooth, thrown } from "./flight.ts";
import { looking } from "./gaze.ts";
import { dropping, fallLength, hanging, hangLength, landingSpeed } from "./hang.ts";
import { gestureLength, gesturing, type Gesture } from "./gesture.ts";
import { EARLY, LAND, landing } from "./landing.ts";
import { DRAWN, handOf, LEAP, pathOf, peekAt, SHOWN, SPRING, type Corner, type Path } from "./path.ts";
import { resting, type Edge, type Placement, type Screen } from "./placement.ts";
import { swungAt } from "./swing.ts";

export type { Point } from "./flight.ts";
export { GESTURES, gestureOf, type Gesture } from "./gesture.ts";
import type { Take } from "./take.ts";
export { takeOf, type Take } from "./take.ts";
export { CORNERS, cornerOf, type Corner } from "./path.ts";
export { resting, type Edge, type Hold, type Placement, type Screen } from "./placement.ts";

/// She comes out of the corner, holds there looking for the island, draws back, and springs.
const EMERGE = 0.2;
const HOLD = 0.2;
const DRAW = 0.12;
const PEEK = EMERGE + HOLD + DRAW + SPRING;
/// When she has hold of the island and pulls it, counted from the summons.
export const PULL_AT = PEEK + LEAP;

const overshoot = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

/// Out of the corner, her eyes find the island before her head turns to it; she draws back and
/// springs out the way she will leap, as fast by the end as the leap begins.
function peeking(t: number, path: Path, screen: Screen, edge: Edge): Placement {
  const face = mixFace(PLAIN, CURIOUS, smooth(0, EMERGE, t));
  const drawing = easeInOut((t - EMERGE - HOLD) / DRAW);
  const shown = t < EMERGE ? SHOWN * overshoot(t / EMERGE) : SHOWN - DRAWN * drawing;
  const nodding = t > EMERGE && t < EMERGE + HOLD ? 0.04 * Math.sin((Math.PI * (t - EMERGE)) / HOLD) : 0;
  const out = peekAt(path.corner, screen, shown, nodding);
  const sprung = Math.max(0, t - (PEEK - SPRING));
  const along = (sprung * sprung) / (2 * SPRING);
  const at = { x: out.x + path.leap.speed.x * along, y: out.y + path.leap.speed.y * along, tilt: out.tilt, turn: 0 };
  const island = { x: edge.x, y: edge.bottom };
  const body: Body = {
    ...STILL,
    head: looking(at, screen.tall, island, smooth(0.8 * EMERGE, EMERGE + 0.16, t)).head,
    eyes: looking(at, screen.tall, island, smooth(0.4 * EMERGE, EMERGE + 0.04, t)).eyes,
  };
  return { ...at, body, face, standing: false, whole: true, holds: null };
}

/// In the air she turns the way she goes, her knees up and her legs trailing, reaching for the
/// edge with the nearer hand, her eyes on it, and comes to it as she will first hang from it,
/// turning over by then as fast as her swing will turn her, so all of her goes on as it was going
/// and only her hand stops. Her hand is kept where her leap carries it, onto the edge.
function leaping(s: number, path: Path, screen: Screen, edge: Edge): Placement {
  const { leap } = path;
  const hips = thrown(leap.start, leap.end, LEAP, leap.gravity, s * LEAP);
  const turning = -path.toward * swungAt(path.swing, 0, 0).rate * LEAP;
  const tilt = leap.leaning + (leap.lands - leap.leaning) * (3 * s * s - 2 * s * s * s) + turning * (s * s * s - s * s);
  const caught = hanging(0, path, screen, edge);
  const joining = smooth(0.75, 1, s);
  const turn = path.across * 0.45 * Math.sin(Math.PI * s) ** 2 * (1 - joining) + caught.turn * joining;
  const feet = feetBelow(hips, tilt, screen.tall);
  const island = { x: edge.x, y: edge.bottom };
  const reaching = smooth(0.15, 0.8, s);
  const arch = Math.sin(Math.PI * s);
  const look = looking({ ...feet, tilt, turn }, screen.tall, island);
  const air: Body = {
    ...STILL,
    tuck: 0.75 * Math.sin(Math.PI * smooth(0, 0.85, s)),
    kick: 0.5 * arch,
    trail: -path.across * 0.35 * arch,
    apart: 0.3 * arch,
    toes: 0.8 * smooth(0, 0.3, s),
    side: -path.across * 0.2 * reaching,
    head: look.head,
    eyes: look.eyes,
    ...sided(
      path.across,
      { ...LIMP, raise: reaching, bend: 0.2 * smooth(0, 0.2, s) + 0.25 * reaching, grip: smooth(0.75, 1, s) },
      { ...LIMP, raise: 0.15 * s + 0.35 * arch, swing: -0.6 * arch, bend: 0.3 * s, flex: 0.3 * arch },
    ),
  };
  const body = mixBody(air, caught.body, joining);
  const face = mixFace(CURIOUS, INTENT, smooth(0, 0.5, s));
  return { ...feet, tilt, turn, body, face, standing: false, whole: true, holds: { left: path.across > 0, at: handOf(feet, path.hand, tilt), firm: smooth(0.7, 1, s) } };
}

/// How long she takes from the summons to standing where she rests, a wave on the way unless told
/// what she does once down.
export function entranceLength(corner: Corner, screen: Screen, edge: Edge, gesture: Gesture = "wave"): number {
  const path = pathOf(corner, screen, edge);
  const length = PULL_AT + hangLength(path, screen, edge) + fallLength(path, screen, edge) + LAND - EARLY + gestureLength(gesture);
  // On a screen or figure with nothing to measure she is simply there, rather than never arriving.
  return screen.tall > 0 && Number.isFinite(length) ? length : 0;
}

/// Where she is a time after the summons: out of a corner, leaping for the island to catch its edge
/// by one hand and pull it open with her weight, swinging from it, letting go on the way up a swing
/// to land a step short of where she rests, and waving, or whatever she does once down.
/// The island's edge is where it has got to as she hangs from it.
export function entering(t: number, corner: Corner, screen: Screen, edge: Edge, gesture: Gesture = "wave", take?: Take): Placement {
  if (!(t < entranceLength(corner, screen, edge, gesture))) return resting(screen);
  const path = pathOf(corner, screen, edge);
  if (t < PEEK) return peeking(t, path, screen, edge);
  if (t < PULL_AT) return leaping((t - PEEK) / LEAP, path, screen, edge);
  const released = PULL_AT + hangLength(path, screen, edge);
  if (t < released) return hanging(t - PULL_AT, path, screen, edge);
  const down = released + fallLength(path, screen, edge);
  if (t < down) return dropping(t - released, path, screen, edge);
  if (t < down + LAND) return landing(t - down, screen, path.toward, landingSpeed(path, screen, edge), gesture, take);
  return gesturing(gesture, t - down - LAND + EARLY, screen, take);
}
