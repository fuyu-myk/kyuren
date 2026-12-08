import { addBody, LEVEL, LIMP, STILL, sided, type Arm, type Body } from "./body.ts";
import { HIPS, hipsOf, SINKS, smooth, sprung, type Point } from "./flight.ts";
import { gesturing, type Gesture } from "./gesture.ts";
import type { Take } from "./take.ts";
import type { Placement, Screen } from "./placement.ts";

export const LAND = 0.65;
/// Her knees give over about this long as her feet touch, as deep as how fast she came down takes
/// them; from so high that it would be deeper than this, in full crouches, they give the quicker.
const SINK = 0.13;
const DEEPEST = 1.2;
/// She comes down a step short of where she rests, her feet this far apart, the leading one where
/// it will stay, leaning back from the way she came by this much, in radians. A foot goes out
/// about this share of her height for each part her feet are apart.
const STANCE = 2.4;
export const OUT = 0.057;
const BACK = 0.2;
/// Her hips carry on over her feet as a spring would let them, this quick and damped, so her
/// sideways speed is spent leaning over her leading foot and coming back, not gone in a moment.
const QUICK = 9;
const DAMPED = 0.6;
/// Her trailing foot comes in under her between these times.
const GATHERS = [0.22, 0.52] as const;
/// On her toes as they touch, her heels down this soon after.
const TIPTOE = 0.5;
const HEELS = 0.07;
/// What she does once down, she has already begun this long before she has done landing.
export const EARLY = 0.2;

/// As her feet touch: where they are, a step short, how she leans back, and where her hips are.
export function alighting(screen: Screen, toward: number): { feet: Point; tilt: number; hips: Point } {
  const feet = { x: screen.rest.x - toward * OUT * STANCE * screen.tall, y: screen.rest.y };
  const tilt = -toward * BACK;
  return { feet, tilt, hips: hipsOf(feet, tilt, screen.tall) };
}

/// Her trailing foot come in under her, from not at all (0) to wholly (1).
const gathered = (l: number) => smooth(GATHERS[0], GATHERS[1], l);

/// How her knees give as she lands: how deep, in full crouches, and over how long.
type Give = { deep: number; over: number };
const SOFT: Give = { deep: 1, over: SINK };

/// Her knees give as fast as her hips were closing on her feet, in points a second, so nothing of
/// her but her feet stops as they touch.
function giving(closing: number, tall: number): Give {
  const deep = (Math.max(0, closing) * SINK) / (Math.E * SINKS * Math.max(1, tall));
  return deep > DEEPEST ? { deep: DEEPEST, over: (SINK * DEEPEST) / deep } : { deep, over: SINK };
}

/// How far her knees have given a while after her feet touch, of the deepest they go.
const sunk = (l: number, give: Give) => (l / give.over) * Math.exp(1 - l / give.over) * (1 - smooth(0.6 * LAND, LAND, l));

/// How she holds herself a while after her feet touch, leaning as she is.
function landed(l: number, toward: number, leaning: number, give: Give): Body {
  const sink = sunk(l, give);
  const easing = 1 - smooth(0, LAND, l);
  const leading: Arm = { ...LIMP, raise: 0.2 * easing + 0.12 * sink, swing: 0.35 * sink, bend: 0.35 * easing, flex: 0.3 * sink };
  const trailing: Arm = { ...LIMP, raise: 0.42 * easing + 0.08 * sink, swing: -0.2 * sink, bend: 0.2 * easing, shrug: 0.5 * sink, flex: -0.2 * sink };
  return {
    ...STILL,
    crouch: give.deep * sink,
    bow: 0.45 * sink,
    apart: STANCE * (1 - gathered(l)),
    kick: toward * 0.3 * Math.sin(Math.PI * gathered(l)),
    toes: TIPTOE * (1 - smooth(0, HEELS, l)),
    shift: toward * 0.6 * smooth(0.04, 0.2, l) * (1 - smooth(GATHERS[1] - 0.1, LAND, l)),
    side: -0.5 * leaning,
    head: { ...LEVEL, nod: 0.3 * sink, tilt: -0.3 * leaning },
    ...sided(toward, leading, trailing),
  };
}

/// How she holds herself as her feet touch, which her fall ends in.
export function alit(toward: number): Body {
  return landed(0, toward, -toward * BACK, SOFT);
}

/// Landing, her leading foot stays where it touched and her knees give; her hips, still going the
/// way they came, in points a second, carry on down and over it and come back, her arms out to
/// steady her; and her trailing foot comes in under her as she rises, as she begins what she does
/// once down.
export function landing(l: number, screen: Screen, toward: number, arriving: Point, gesture: Gesture, take?: Take): Placement {
  const lever = Math.max(1, HIPS * screen.tall);
  const stood = (apart: number) => -OUT * apart * screen.tall;
  const from = stood(STANCE) - Math.sin(BACK) * lever;
  const give = giving(toward * arriving.x * Math.sin(BACK) + arriving.y * Math.cos(BACK), screen.tall);
  const hips = sprung(from, toward * arriving.x, 0, QUICK, DAMPED, l) * (1 - smooth(0.7 * LAND, LAND, l));
  const feet = stood(STANCE * (1 - gathered(l)));
  const reach = lever - SINKS * screen.tall * give.deep * sunk(l, give);
  const tilt = toward * Math.asin(Math.max(-0.7, Math.min(0.7, (hips - feet) / Math.max(1, reach))));
  const turn = toward * 0.3 * (1 - smooth(0, 0.45, l));
  const begun = gesturing(gesture, l - LAND + EARLY, screen, take);
  const body = addBody(landed(l, toward, tilt, give), begun.body);
  return { ...begun, x: screen.rest.x + toward * feet, tilt: tilt + begun.tilt, turn: turn + begun.turn, body };
}
