import { mixBody, STILL } from "./body.ts";
import type { Freed } from "./ease.ts";
import { mixFace, PLAIN } from "./face.ts";
import { BANGS, tidying } from "./bangs.ts";
import { BEND, bending } from "./bend.ts";
import { smooth } from "./flight.ts";
import { checking, NAILS } from "./nails.ts";
import type { Stance } from "./placement.ts";
import { STRETCH, stretching } from "./stretch.ts";
import { paced, STEADY, taken, takeOf, type Take } from "./take.ts";
import { VIBE, vibing } from "./vibe.ts";

/// What she does now and then with nothing asked of her.
export const FIDGETS = ["bangs", "vibe", "nails", "stretch", "bend"] as const;
export type Fidget = (typeof FIDGETS)[number];

/// Each takes so long, and frees from behind her back only the hands it uses: neither, the one
/// toward the middle of the screen, or both. A hand it has no use for stays where it was. A hand
/// put up near her face waits for the hand to be round first; her stretches do not, her arms
/// already on their way up as they come round, so they never hang a moment before they go.
const DOING: Record<Fidget, { length: number; frees: 0 | 1 | 2; waits: boolean; at: (w: number, toward: number) => Stance }> = {
  bangs: { length: BANGS, frees: 1, waits: true, at: (w, toward) => tidying(w, toward, 0) },
  vibe: { length: VIBE, frees: 0, waits: false, at: vibing },
  nails: { length: NAILS, frees: 1, waits: true, at: checking },
  stretch: { length: STRETCH, frees: 2, waits: false, at: stretching },
  bend: { length: BEND, frees: 2, waits: false, at: bending },
};
/// Her two ways of stretching count as one thing done, so one does not follow the other.
const ALIKE: readonly Fidget[] = ["stretch", "bend"];
const same = (one: Fidget, other: Fidget | null) => one === other || (other !== null && ALIKE.includes(one) && ALIKE.includes(other));
/// She waits at least this long between them and up to this much longer, and one cut short by
/// something asked of her is let go over this long.
const WAITS = 6;
const LONGER = 10;
const DROPS = 0.6;
/// Her hands come round from behind her over this long as she begins, and go back as she ends,
/// and what she does with them waits this long for them and is over this long before the end.
/// Hands not waited for take this long over it, since her arms are moving all the while.
const FREES = 0.65;
const LEAD = 0.35;
const EASY = 0.9;

/// What she is doing of her own, since when and in what take, or nothing and when she may next
/// begin, and when what she is doing was cut short.
export type Idling = { doing: Fidget | null; since: number; cut: number | null; last: Fidget | null; take: Take };
export const WAITING: Idling = { doing: null, since: 0, cut: null, last: null, take: STEADY };

export function fidgetLength(fidget: Fidget): number {
  const { length, waits } = DOING[fidget];
  return waits ? length + 2 * LEAD : length;
}

export function fidgetOf(chance: number, last: Fidget | null): Fidget {
  const others = FIDGETS.filter((one) => !same(one, last));
  return others[Math.min(others.length - 1, Math.max(0, Math.floor(chance * others.length)))] ?? "vibe";
}

/// A moment on: free to, she begins one when her wait is up, never what she did last, or at once
/// the one asked for; no longer free, she cuts it short and waits again.
export function idling(was: Idling, t: number, free: boolean, chance: () => number, wanted?: Fidget): Idling {
  if (was.doing) {
    const over = was.cut !== null ? t >= was.cut + DROPS : t >= was.since + fidgetLength(was.doing);
    if (over) return { doing: null, since: t + WAITS + LONGER * chance(), cut: null, last: was.doing, take: STEADY };
    return !free && was.cut === null ? { ...was, cut: t } : was;
  }
  if (!free) return { ...was, since: Math.max(was.since, t + WAITS / 2) };
  if (wanted) return { ...was, doing: wanted, since: t, take: takeOf(chance()) };
  return t >= was.since ? { ...was, doing: fidgetOf(chance(), was.last), since: t, take: takeOf(chance()) } : was;
}

/// How she holds herself for it at a moment, and how far each hand is freed for it.
export function fidgeting(now: Idling, t: number, toward: number): { stance: Stance; freed: Freed } | null {
  if (!now.doing) return null;
  const { length, frees, waits, at } = DOING[now.doing];
  const whole = fidgetLength(now.doing);
  const w = t - now.since;
  const kept = now.cut === null ? 1 : 1 - smooth(now.cut, now.cut + DROPS, t);
  const doing = Math.min(length, Math.max(0, waits ? w - LEAD : w));
  const stance = taken(at(paced(doing, length, now.take), toward), doing, length, now.take);
  const round = waits ? FREES : EASY;
  const free = frees ? kept * smooth(0, round, w) * (1 - smooth(whole - round, whole, w)) : 0;
  const freed = frees === 2 ? { left: free, right: free } : toward > 0 ? { left: free, right: 0 } : { left: 0, right: free };
  return { stance: { tilt: 0, turn: 0, body: mixBody(STILL, stance.body, kept), face: mixFace(PLAIN, stance.face, kept * smooth(0, 0.3, w)) }, freed };
}
