import type { Body } from "./body.ts";
import { chanced } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// How one doing of a thing differs from the last: how far its middle comes early or late and one
/// half is hurried against the other, as shares of its length; how large her body and her head
/// make it; and where a slow drift of her own is in its turn.
export type Take = { early: number; uneven: number; body: number; head: number; drift: number };
export const STEADY: Take = { early: 0, uneven: 0, body: 1, head: 1, drift: 0 };

/// She is never more than this much of a length early or late, so time still only runs forward,
/// and never larger or smaller than by this share.
const EARLY = 0.035;
const UNEVEN = 0.02;
const LARGER = 0.18;
/// Her drift: this far to a side, in radians, this many times a second.
const DRIFTS = 0.018;
const SLOW = 0.27;

/// A take of its own for each chance from 0 to 1, the same for the same chance.
export function takeOf(chance: number): Take {
  const about = (kind: number) => 2 * chanced(chance, kind) - 1;
  return { early: EARLY * about(11), uneven: UNEVEN * about(12), body: 1 + LARGER * about(13), head: 1 + LARGER * about(14), drift: 2 * Math.PI * chanced(chance, 15) };
}

/// The moment of a thing so long that she is at, a while into this take of it: the same at its
/// start and end, and a little before or after in between.
export function paced(w: number, length: number, take: Take): number {
  const u = Math.min(1, Math.max(0, w / length));
  return length * (u + take.early * Math.sin(Math.PI * u) + take.uneven * Math.sin(2 * Math.PI * u));
}

/// How she holds herself at that moment in this take: her spine and head doing more or less of
/// it, most in its middle and as set at its ends, and drifting a little of their own while she is
/// in it, so a hold is never quite still.
export function taken(stance: Stance, w: number, length: number, take: Take): Stance {
  if (take === STEADY) return stance;
  const into = Math.sin(Math.PI * Math.min(1, Math.max(0, w / length)));
  const drift = DRIFTS * into ** 2 * Math.sin(2 * Math.PI * SLOW * w + take.drift);
  const [more, tall] = [1 + (take.body - 1) * into, 1 + (take.head - 1) * into];
  const { body } = stance;
  const varied: Body = {
    ...body,
    crouch: body.crouch * more,
    shift: body.shift * more,
    bow: body.bow * more,
    side: body.side * more + drift,
    twist: body.twist * more - 0.7 * drift,
    head: { nod: body.head.nod * tall, turn: body.head.turn * tall, tilt: body.head.tilt * tall + 0.8 * drift },
  };
  return { ...stance, body: varied };
}
