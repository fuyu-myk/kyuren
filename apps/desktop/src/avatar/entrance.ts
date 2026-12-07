export type Point = { x: number; y: number };

/// Where she is at a moment, in points from the screen's top left: her feet, how far she leans
/// clockwise from upright, how far her arms are raised, and whether she needs the whole screen to
/// move over or only the frame she rests in.
export type Placement = { x: number; y: number; tilt: number; arms: number; whole: boolean };

/// The screen she moves over: its size, where her feet rest, how tall she stands and how high her
/// raised hands reach above her feet.
export type Screen = { width: number; height: number; rest: Point; tall: number; reach: number };

/// The middle of the island's bottom edge, which she hangs from to pull it open.
export type Edge = { x: number; bottom: number };

export const CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type Corner = (typeof CORNERS)[number];

const EMERGE = 0.2;
const HOLD = 0.3;
const DIP = 0.1;
const PEEK = EMERGE + HOLD + DIP;
const LEAP = 0.5;
/// When she has hold of the island and pulls it, counted from the summons.
export const PULL_AT = PEEK + LEAP;
const HANG = 0.55;
const DROP = 0.6;
export const ENTERED = PULL_AT + HANG + DROP;
export const GONE = 0.55;

/// Head and shoulders, leaning in from the corner, a third of her height along the edge from it so
/// a screen's rounded corner does not hide her.
const SHOWN = 0.34;
const LEAN = 0.6;
const INSET = 0.3;

export function cornerOf(chance: number): Corner {
  return CORNERS[Math.min(CORNERS.length - 1, Math.max(0, Math.floor(chance * CORNERS.length)))] ?? "bottom-right";
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (from: number, to: number, x: number) => {
  const k = clamp((x - from) / (to - from));
  return k * k * (3 - 2 * k);
};
const easeInOut = (x: number) => (1 - Math.cos(Math.PI * clamp(x))) / 2;
const overshoot = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

function axis(tilt: number): Point {
  return { x: Math.sin(tilt), y: -Math.cos(tilt) };
}

/// Turning and flying, she turns about her middle, not her feet.
function middleOf(feet: Point, tilt: number, tall: number): Point {
  const up = axis(tilt);
  return { x: feet.x + (up.x * tall) / 2, y: feet.y + (up.y * tall) / 2 };
}

function feetOf(middle: Point, tilt: number, tall: number): Point {
  const up = axis(tilt);
  return { x: middle.x - (up.x * tall) / 2, y: middle.y - (up.y * tall) / 2 };
}

/// Thrown from one point to another under its own weight: a parabola, a little higher than the
/// higher of the two.
function arc(from: Point, to: Point, rise: number, s: number): Point {
  const lift = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - rise };
  const a = (1 - s) * (1 - s);
  const b = 2 * s * (1 - s);
  const c = s * s;
  return { x: a * from.x + b * lift.x + c * to.x, y: a * from.y + b * lift.y + c * to.y };
}

function peekAt(corner: Corner, screen: Screen, shown: number, wobble: number): Placement {
  const left = corner.endsWith("left");
  const top = corner.startsWith("top");
  const base = { x: left ? screen.tall * INSET : screen.width - screen.tall * INSET, y: top ? 0 : screen.height };
  const lean = top ? Math.PI - LEAN : LEAN;
  const tilt = (left ? lean : -lean) + wobble;
  const up = axis(tilt);
  const hidden = (1 - shown) * screen.tall;
  return { x: base.x - up.x * hidden, y: base.y - up.y * hidden, tilt, arms: 0, whole: true };
}

function peeking(t: number, corner: Corner, screen: Screen): Placement {
  if (t < EMERGE) return peekAt(corner, screen, SHOWN * overshoot(t / EMERGE), 0);
  if (t < EMERGE + HOLD) return peekAt(corner, screen, SHOWN, 0.07 * Math.sin((2 * Math.PI * (t - EMERGE)) / HOLD));
  return peekAt(corner, screen, SHOWN - 0.05 * easeInOut((t - EMERGE - HOLD) / DIP), 0);
}

/// Hanging, she swings about her hands, which stay on the edge.
function hanging(h: number, screen: Screen, edge: Edge): Placement {
  const tilt = 0.1 * Math.sin((2 * Math.PI * h) / 0.5) * (1 - clamp(h / HANG));
  const up = axis(tilt);
  return { x: edge.x - up.x * screen.reach, y: edge.bottom - up.y * screen.reach, tilt, arms: 1, whole: true };
}

/// Where she is a time after the summons: out of a corner, across to the island to pull it open,
/// and down to where she rests. The island's edge is where it has got to as she hangs from it.
export function entering(t: number, corner: Corner, screen: Screen, edge: Edge): Placement {
  if (t >= ENTERED) return { ...screen.rest, tilt: 0, arms: 0, whole: false };
  if (t < PEEK) return peeking(t, corner, screen);
  if (t < PULL_AT) {
    const s = (t - PEEK) / LEAP;
    const from = peeking(PEEK, corner, screen);
    const to = hanging(0, screen, edge);
    const middle = arc(middleOf(from, from.tilt, screen.tall), middleOf(to, 0, screen.tall), 0.3 * screen.tall, s);
    const tilt = from.tilt * (1 - easeInOut(s));
    return { ...feetOf(middle, tilt, screen.tall), tilt, arms: smooth(0.35, 1, s), whole: true };
  }
  if (t < PULL_AT + HANG) return hanging(t - PULL_AT, screen, edge);
  const s = (t - PULL_AT - HANG) / DROP;
  const from = middleOf(hanging(HANG, screen, edge), 0, screen.tall);
  const to = middleOf(screen.rest, 0, screen.tall);
  const middle = arc(from, to, 0.25 * screen.tall, s);
  const tilt = 0.18 * Math.sin(Math.PI * s) * Math.sign(to.x - from.x);
  return { ...feetOf(middle, tilt, screen.tall), tilt, arms: 1 - smooth(0, 0.5, s), whole: true };
}

/// Where she is a time after the summons ended, jumping off the nearer side of the screen from
/// wherever she was; nowhere once she is gone.
export function leaving(t: number, from: Placement, screen: Screen): Placement | null {
  if (t >= GONE) return null;
  const s = t / GONE;
  const start = middleOf(from, from.tilt, screen.tall);
  const away = start.x < screen.width / 2 ? -1 : 1;
  const end = { x: away < 0 ? -screen.tall : screen.width + screen.tall, y: screen.height + 0.3 * screen.tall };
  const middle = arc(start, end, 0.45 * screen.tall, s);
  const tilt = from.tilt + (away * 0.5 - from.tilt) * easeInOut(s);
  return { ...feetOf(middle, tilt, screen.tall), tilt, arms: from.arms + (0.3 - from.arms) * smooth(0, 0.6, s), whole: true };
}
