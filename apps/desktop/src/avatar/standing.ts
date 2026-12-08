import { addBody, type Body } from "./body.ts";
import { atEase } from "./ease.ts";
import type { Face } from "./face.ts";
import { fidgeting, idling, WAITING, type Fidget, type Idling } from "./fidget.ts";
import { bearing, IDLE, mannerOf, turning, type Manners } from "./manner.ts";
import type { Placement, Screen } from "./placement.ts";
import type { Voice } from "./pose.ts";

/// How she is standing: how much of each manner she is in, the voice it was last chosen for and
/// the chance it was chosen by, and what she is doing of her own.
export type Standing = { manners: Manners; heard: Voice; chance: number; idle: Idling };
export const STOOD: Standing = { manners: IDLE, heard: "idle", chance: 0, idle: WAITING };

/// A moment on. A new voice picks its manner afresh, so thinking is not the same pose each time,
/// and she does something of her own only while she rests, settled, with nothing asked of her.
export function stood(was: Standing, t: number, dt: number, voice: Voice, settled: number, chance: () => number, wanted?: Fidget): Standing {
  const picked = voice === was.heard ? was.chance : chance();
  const free = settled >= 1 && voice === "idle";
  return { manners: turning(was.manners, mannerOf(voice, picked), dt), heard: voice, chance: picked, idle: idling(was.idle, t, free, chance, wanted) };
}

/// Each part of her face as much as the more of the two has it.
const more = (a: Face, b: Face): Face => Object.fromEntries(Object.keys(a).map((part) => [part, Math.max(a[part as keyof Face], b[part as keyof Face])])) as Face;

/// Her body and face as she is placed, with how she stands and what she does of her own on top.
export function standingAt(now: Standing, at: Placement, t: number, settled: number, screen: Screen): { body: Body; face: Face } {
  const toward = Math.sign(screen.width / 2 - screen.rest.x) || -1;
  const own = fidgeting(now.idle, t, toward);
  const body = atEase(own ? addBody(at.body, own.stance.body) : at.body, t, settled, bearing(t, now.manners), own?.freed);
  return { body, face: own ? more(at.face, own.stance.face) : at.face };
}
