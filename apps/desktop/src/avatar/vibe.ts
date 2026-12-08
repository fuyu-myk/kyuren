import { LEVEL, LIMP, STILL, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { HUMMING } from "./faces.ts";
import { smooth } from "./flight.ts";
import type { Stance } from "./placement.ts";

/// The beat of the tune in her head, a second: her head and knees keep it, and her hips and
/// shoulders stay to one side for two of them before they go to the other.
const BEAT = 1.85;
const ASIDE = 2;
/// How sharply she goes from one side to the other, between the bobs and not during one.
const SHARP = 2.4;
export const VIBE = (6 * ASIDE) / BEAT;

/// She bobs along to a tune only she hears, her eyes shut, her hands where they were.
export function vibing(w: number): Stance {
  const into = smooth(0, 0.8, w) * (1 - smooth(VIBE - 0.9, VIBE, w));
  const beat = 2 * Math.PI * BEAT * w;
  const down = into * (0.5 - 0.5 * Math.cos(beat));
  const across = (into * Math.tanh(SHARP * Math.sin(beat / (2 * ASIDE)))) / Math.tanh(SHARP);
  const body: Body = {
    ...STILL,
    crouch: 0.05 * down,
    shift: 0.45 * across,
    side: 0.05 * across + 0.03 * across * down,
    twist: 0.06 * across,
    head: { ...LEVEL, nod: 0.1 * down - 0.03 * into, tilt: 0.09 * across + 0.04 * across * down },
    left: { ...LIMP, shrug: 0.3 * Math.max(0, across) * (0.6 + 0.4 * down) },
    right: { ...LIMP, shrug: 0.3 * Math.max(0, -across) * (0.6 + 0.4 * down) },
  };
  return { tilt: 0, turn: 0, body, face: mixFace(PLAIN, HUMMING, into) };
}
