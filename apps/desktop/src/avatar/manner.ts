import { addArm, AHEAD, LEVEL, LIMP, type Arm, type Body, type Eyes, type Head } from "./body.ts";
import { smooth } from "./flight.ts";
import { chanced, there } from "./pace.ts";
import type { Voice } from "./pose.ts";

/// How she stands for what Kyuren is doing. Thinking has two, one arm across her or a hand on her
/// hip, so it is not the same pose every time.
export const MANNERS = ["idle", "listening", "pondering", "musing", "speaking"] as const;
export type Manner = (typeof MANNERS)[number];
/// How much of each she is in, adding up to one, so she passes from one to another and never jumps.
export type Manners = Record<Manner, number>;
export const IDLE: Manners = { idle: 1, listening: 0, pondering: 0, musing: 0, speaking: 0 };

/// She takes about this long to go most of the way from one to another, quick to set off.
const TURNS = 0.4;

export function mannerOf(voice: Voice, chance: number): Manner {
  return voice === "thinking" ? (chance < 0.5 ? "pondering" : "musing") : voice;
}

export function turning(was: Manners, to: Manner, dt: number): Manners {
  const k = dt > 0 ? 1 - Math.exp(-dt / TURNS) : 0;
  return Object.fromEntries(MANNERS.map((one) => [one, was[one] + ((one === to ? 1 : 0) - was[one]) * k])) as Manners;
}

type Arms = Pick<Body, "left" | "right">;
/// Her hands held behind her back, one a little higher; a fist at her chin with the other arm
/// across her under its elbow, or the other hand on her hip. Her wrists are bent back a little in
/// each, so a hand stands clear of the cuff of a wide sleeve and is not lost in it.
const BEHIND: Arms = {
  left: { ...LIMP, swing: -0.5, bend: 0.9, twist: -2.18, grip: 0.3, flex: 0.3 },
  right: { ...LIMP, swing: -0.46, bend: 0.82, twist: -2.28, grip: 0.4, flex: 0.2 },
};
const CHIN: Arm = { ...LIMP, raise: 0.16, swing: 0.68, bend: 1.6, twist: -0.7, grip: 0.6, flex: -0.2 };
const ACROSS: Arm = { ...LIMP, swing: 0.48, bend: 1.12, twist: -1.3, grip: 0.3, flex: -0.2 };
const HIP: Arm = { ...LIMP, raise: 0.4, swing: -0.2, bend: 1.3, twist: -1.0, grip: 0.2, flex: -0.4 };
const HOLDS: Partial<Record<Manner, Arms>> = {
  idle: BEHIND,
  listening: BEHIND,
  pondering: { left: CHIN, right: ACROSS },
  musing: { left: HIP, right: CHIN },
};
/// Between two holds her arms are turned this differently or more, in radians, she lets her elbows
/// straighten by this much on the way, so her forearms drop and come up again and do not sweep
/// round through her, and lifts them out from her side by this much, so a hand passes outside her
/// hip and thigh and not through them.
const APART = 0.4;
const UNBENDS = 0.75;
const CLEARS = 0.08;

/// One arm as much in each hold as she is in its manner, setting off gently, and straighter the
/// further the holds are from one another.
function between(side: "left" | "right", manners: Manners, held: number): Arm {
  const eased = MANNERS.flatMap((manner) => (HOLDS[manner] ? [{ arm: HOLDS[manner][side], share: smooth(0, 1, manners[manner] / held) }] : []));
  const whole = eased.reduce((sum, { share }) => sum + share, 0) || 1;
  const holds = eased.map(({ arm, share }) => ({ arm, share: share / whole }));
  const mixed = holds.reduce((sum, { arm, share }) => addArm(sum, arm, share), LIMP);
  const spread = holds.reduce((sum, { arm, share }) => sum + share * Math.abs(arm.twist - mixed.twist), 0);
  const passing = Math.min(1, spread / APART);
  return { ...mixed, bend: mixed.bend * (1 - UNBENDS * passing), raise: mixed.raise + CLEARS * passing };
}

/// How much of her swaying from leg to leg each leaves her.
const SWAYS: Manners = { idle: 1, listening: 0.12, pondering: 0.45, musing: 0.45, speaking: 0.8 };

/// Her eyes go somewhere new at odd moments and stay a while, as often back to whoever she faces.
const LOOK = 0.8;
function gazing(t: number, takes: number): Eyes {
  const slot = Math.floor(t / LOOK);
  const picked = (k: number): Eyes => (chanced(k, 2) < 0.3 ? AHEAD : { turn: 0.36 * (chanced(k, 3) - 0.5), nod: 0.16 * chanced(k, 4) - 0.1 });
  const held = (k: number): Eyes => {
    for (let j = k; j > k - 12; j--) if (chanced(j, 1) < 0.38) return picked(j);
    return AHEAD;
  };
  const [was, now, k] = [held(slot - 1), held(slot), smooth(0, takes, t - slot * LOOK)];
  return { turn: was.turn + (now.turn - was.turn) * k, nod: was.nod + (now.nod - was.nod) * k };
}

/// Now and then, by chance for each stretch of time this long, something that comes and goes.
function nowAndThen(t: number, every: number, often: number, kind: number, shape: (into: number) => number): number {
  const slot = Math.floor(t / every);
  return chanced(slot, kind) < often ? shape(t - slot * every) : 0;
}

type Bearing = { arms: Arms; held: number; head: Head; eyes: Eyes; sway: number };

function alone(manner: Manner, t: number): { head: Head; eyes: Eyes } {
  if (manner === "idle") {
    const [eyes, head] = [gazing(t, 0.16), gazing(t - 0.2, 0.6)];
    return { head: { ...LEVEL, turn: 0.7 * head.turn, nod: 0.5 * head.nod }, eyes };
  }
  if (manner === "listening") {
    const nod = nowAndThen(t, 1.7, 0.6, 5, (into) => there(0.1, 0.34, 0.8, into) + (chanced(Math.floor(t / 1.7), 6) < 0.35 ? 0.7 * there(0.8, 1.0, 1.5, into) : 0));
    return { head: { ...LEVEL, nod: 0.13 * nod - 0.1 }, eyes: { nod: -0.07, turn: 0 } };
  }
  if (manner === "pondering" || manner === "musing") {
    const side = manner === "pondering" ? 1 : -1;
    const up = nowAndThen(t, 2.6, 0.6, 7, (into) => smooth(0.15, 0.5, into) * (1 - smooth(1.6, 2.2, into)));
    return { head: { nod: 0.04 - 0.1 * up, turn: -side * 0.08 * up, tilt: side * (0.14 + 0.04 * up) }, eyes: { nod: 0.04 - 0.17 * up, turn: -side * 0.14 * up } };
  }
  return { head: LEVEL, eyes: AHEAD };
}

/// How she holds her arms, head and eyes at a moment for as much of each manner as she is in:
/// the arms she holds, how much she holds them and not lets them hang, and how much she sways.
export function bearing(t: number, manners: Manners): Bearing {
  let [held, sway] = [0, 0];
  let [head, eyes]: [Head, Eyes] = [LEVEL, AHEAD];
  for (const manner of MANNERS) {
    const share = manners[manner];
    if (HOLDS[manner]) held += share;
    const own = alone(manner, t);
    head = { nod: head.nod + own.head.nod * share, turn: head.turn + own.head.turn * share, tilt: head.tilt + own.head.tilt * share };
    eyes = { nod: eyes.nod + own.eyes.nod * share, turn: eyes.turn + own.eyes.turn * share };
    sway += SWAYS[manner] * share;
  }
  const arms = held > 1e-6 ? { left: between("left", manners, held), right: between("right", manners, held) } : { left: LIMP, right: LIMP };
  return { arms, held, head, eyes, sway };
}

export const LOOSE: Bearing = { arms: { left: LIMP, right: LIMP }, held: 0, head: LEVEL, eyes: AHEAD, sway: 1 };
export type { Bearing };
