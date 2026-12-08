import { LEVEL, LIMP, mixBody, STILL, sided, type Arm, type Body } from "./body.ts";
import { mixFace } from "./face.ts";
import { BEAMING, GLEE, INTENT, STARTLED, WHEE } from "./faces.ts";
import { axis, clamp, feetBelow, GRAVITY, settled, smooth, type Point } from "./flight.ts";
import { looking } from "./gaze.ts";
import { alighting, alit } from "./landing.ts";
import { hungFrom, type Path } from "./path.ts";
import type { Edge, Placement, Screen } from "./placement.ts";
import { fastest, hangOf, LETS_GO, swungAt } from "./swing.ts";

/// Her knees come up as her weight comes onto her arm, and her arm, bent as it catches hold, folds
/// further to how fast she came up under her hand, or straightens to how fast she dropped away
/// below it, over about this long, before it straightens.
const CATCH = 0.12;
const GIVE = 0.09;
const BENT = 0.45;
const FOLDS = 7;
/// Her legs scissor as she dangles, this often.
const KICK = 0.55;
/// Her feet and the curve of her back trail behind her swing, and she turns to face the way it
/// carries her, by this much for each radian a second she swings at.
const TRAILS = 0.22;
const CURVES = 0.09;
const FACES = 0.07;
/// She throws her legs on ahead of her over this long before she lets go.
const THROWS = 0.35;
/// Flying, she rights herself this quickly, and however little she has to fall she is in the air
/// at least this long.
const RIGHTS = 8;
const BRIEFEST = 0.1;
/// However short the drop, she comes out of the shape she hung in over this long, and her feet go
/// out for the ground over this long before they touch it.
const LOOSENS = 0.14;
const REACHES = 0.17;

/// Let go, she flies to where she comes down: where her hips are and how fast they go as she lets
/// go, how far back she comes as she falls, the weight she falls under, how she leans and how fast
/// she is turning over, how fast her swing must fling her, in radians a second, and how long she
/// is in the air.
type Fall = { hips: Point; speed: Point; back: number; gravity: number; tilt: number; rate: number; fling: number; length: number };

/// Her hips leave along the way her swing is carrying them, as fast as lands them where she comes
/// down, so her flight follows on from her swing. On a screen so narrow that she comes down nearer
/// than her swing would carry her, she lets go at the top of it and comes back as she falls.
function fallOf(path: Path, screen: Screen, edge: Edge): Fall {
  const hips = { x: edge.x + path.toward * path.reach * Math.sin(LETS_GO), y: edge.bottom + path.reach * Math.cos(LETS_GO) };
  const onto = alighting(screen, path.toward).hips;
  const along = path.toward * (onto.x - hips.x);
  const ahead = Math.max(0, along);
  const gravity = GRAVITY * screen.tall;
  const length = Math.sqrt(Math.max(BRIEFEST * BRIEFEST, (2 * (onto.y - hips.y + ahead * Math.tan(LETS_GO))) / gravity));
  const fling = ahead / (length * Math.cos(LETS_GO) * path.reach);
  return {
    hips,
    speed: { x: (path.toward * ahead) / length, y: (onto.y - hips.y) / length - (gravity * length) / 2 },
    back: path.toward * (along - ahead),
    gravity,
    tilt: path.poise - path.toward * LETS_GO,
    rate: -path.toward * fling,
    fling,
    length,
  };
}

/// How long she hangs from the island, and then how long she is in the air.
export function hangLength(path: Path, screen: Screen, edge: Edge): number {
  return hangOf(path.swing, fallOf(path, screen, edge).fling);
}

export function fallLength(path: Path, screen: Screen, edge: Edge): number {
  return fallOf(path, screen, edge).length;
}

/// How fast her hips are going, across and down, as her feet touch, in points a second.
export function landingSpeed(path: Path, screen: Screen, edge: Edge): Point {
  const fall = fallOf(path, screen, edge);
  return { x: fall.speed.x + (2 * fall.back) / fall.length, y: fall.speed.y + fall.gravity * fall.length };
}

const within = (x: number, most: number) => Math.max(-most, Math.min(most, x));

/// Hanging, she swings about her hand, which stays on the edge wherever the edge has got to: her
/// feet and back trailing the swing, her knees coming up as she swings back, her head kept nearer
/// upright than she is, and her legs thrown on ahead of her as she lets go.
export function hanging(h: number, path: Path, screen: Screen, edge: Edge): Placement {
  const fall = fallOf(path, screen, edge);
  const length = hangOf(path.swing, fall.fling);
  const { far, rate } = swungAt(path.swing, fall.fling, h);
  const tilt = path.poise - path.toward * far;
  const turning = -path.toward * rate;
  const flung = smooth(length - THROWS, length, h);
  const letting = smooth(length - 0.3, length, h);
  const jolt = (h / CATCH) * Math.exp(1 - h / CATCH);
  const given = path.rising * h * Math.exp(-h / GIVE);
  const back = clamp(-rate / fastest(path.swing));
  const swift = clamp(Math.abs(rate) / fastest(path.swing));
  const kicking = Math.sin((2 * Math.PI * h) / KICK) * smooth(0.1, 0.4, h) * (1 - flung);

  const held = { x: edge.x, y: edge.bottom };
  const rigid = hungFrom(held, path.hand, tilt);
  const toHand = axis(tilt - path.poise);
  // She faces the way her swing carries her, settling as she throws her legs on the way she will
  // be facing as she lets go, so she is not still turning to face as her flight takes over.
  const facing = (swinging: number) => within(FACES * path.toward * swinging, 0.3);
  const last = facing(swungAt(path.swing, fall.fling, length).rate);
  const at = { x: rigid.x + toHand.x * given, y: rigid.y + toHand.y * given, tilt, turn: facing(rate) + (last - facing(rate)) * flung };

  const eager = looking(at, screen.tall, screen.rest, smooth(length - 0.4, length - 0.15, h));
  const glance = looking(at, screen.tall, screen.rest, smooth(length - 0.55, length - 0.3, h));
  const upward = 1 - smooth(0.08, 0.35, h);
  const folded = Math.max(0, BENT * (1 - smooth(CATCH, 0.4, h)) + within((FOLDS * given) / Math.max(1, screen.tall), 1 - BENT));
  const gripping: Arm = { ...LIMP, raise: 1, grip: 1, bend: folded + 0.3 * Math.sin(Math.PI * flung) };
  const free: Arm = { ...LIMP, raise: 0.15 + 0.2 * swift + 0.15 * jolt, swing: -0.6 * kicking, bend: 0.3 + 0.15 * swift, flex: 0.35 * swift };
  const body: Body = {
    ...STILL,
    tuck: (0.45 * jolt + 0.1 + 0.25 * back) * (1 - 0.8 * flung),
    kick: 0.6 * kicking,
    trail: within(TRAILS * turning, 1) * (1 - flung) + path.toward * 0.9 * flung,
    apart: 0.15 + 0.15 * swift,
    toes: 0.8,
    side: within(CURVES * turning, 0.3) * (1 - flung) + path.toward * 0.25 * flung,
    twist: 0.5 * at.turn,
    head: { ...LEVEL, nod: -0.3 * upward + eager.head.nod, turn: eager.head.turn, tilt: -0.35 * (tilt - path.poise) * (1 - letting) + eager.head.tilt },
    eyes: { nod: -0.1 * upward + glance.eyes.nod, turn: glance.eyes.turn },
    ...sided(path.across, gripping, free),
  };
  const startled = smooth(0, 0.1, h) * (1 - smooth(0.15, 0.35, h));
  const face = mixFace(mixFace(mixFace(INTENT, GLEE, smooth(0.15, 0.4, h)), STARTLED, 0.9 * startled), WHEE, letting);
  return { x: at.x, y: at.y, tilt, turn: at.turn, body, face, standing: false, whole: true, holds: { left: path.across > 0, at: held, firm: 1 } };
}

/// How she holds herself in the air on the way down: knees drawn up and then her feet reaching
/// apart for the ground, the hand that held on still high, and her eyes on where she will land.
function flying(s: number, path: Path, look: ReturnType<typeof looking>): Body {
  const freed: Arm = { ...LIMP, raise: 1 - 0.5 * smooth(0, 0.5, s), bend: 0.3 * smooth(0, 0.5, s), grip: 1 - smooth(0, 0.25, s), flex: 0.4 * Math.sin(Math.PI * s) };
  const free: Arm = { ...LIMP, raise: 0.25 + 0.25 * Math.sin(Math.PI * s), bend: 0.3, flex: 0.25 * Math.sin(Math.PI * s) };
  return {
    ...STILL,
    tuck: 0.15 + 0.5 * Math.sin(Math.PI * smooth(0, 0.8, s)),
    apart: 0.3 + 0.5 * smooth(0.2, 0.7, s),
    toes: 0.8,
    bow: 0.15 * Math.sin(Math.PI * s),
    side: path.toward * 0.25 * Math.sin(Math.PI * s),
    head: look.head,
    eyes: look.eyes,
    ...sided(path.across, freed, free),
  };
}

/// Let go on the way up a swing, she flies down to where she rests, still turning over the way
/// the swing turned her and righting herself as she goes, to come down feet first.
export function dropping(d: number, path: Path, screen: Screen, edge: Edge): Placement {
  const fall = fallOf(path, screen, edge);
  const s = d / fall.length;
  const hips = { x: fall.hips.x + fall.speed.x * d + fall.back * s * s, y: fall.hips.y + fall.speed.y * d + (fall.gravity * d * d) / 2 };
  const onto = alighting(screen, path.toward);
  const righted = (after: number) => settled(fall.tilt, fall.rate, onto.tilt, RIGHTS, after);
  const tilt = righted(d) + (onto.tilt - righted(fall.length)) * smooth(0, 1, s);
  const before = hanging(hangOf(path.swing, fall.fling), path, screen, edge);
  const turn = before.turn + (path.toward * 0.3 - before.turn) * smooth(0, 0.4, s) + path.toward * 0.15 * Math.sin(Math.PI * s) ** 2;
  const feet = feetBelow(hips, tilt, screen.tall);
  const look = looking({ ...feet, tilt, turn }, screen.tall, screen.rest, 1 - 0.6 * smooth(0.7, 1, s));
  const air = mixBody(before.body, flying(s, path, look), smooth(0, LOOSENS, d));
  const body = mixBody(air, alit(path.toward), smooth(fall.length - REACHES, fall.length, d));
  const face = mixFace(WHEE, BEAMING, smooth(0.75, 1, s));
  return { ...feet, tilt, turn, body, face, standing: false, whole: true, holds: null };
}
