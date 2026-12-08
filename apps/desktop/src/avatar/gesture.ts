import { BANGS, tidying } from "./bangs.ts";
import { PHEW, wiping } from "./phew.ts";
import type { Placement, Screen, Stance } from "./placement.ts";
import { paced, STEADY, taken, type Take } from "./take.ts";
import { TOTTER, tottering } from "./totter.ts";
import { WAVE, waving } from "./wave.ts";

/// What she does once she is down, before she rests.
export const GESTURES = ["wave", "phew", "bangs"] as const;
export type Gesture = (typeof GESTURES)[number];

const DOING: Record<Gesture, { length: number; at: (w: number, toward: number) => Stance }> = {
  wave: { length: WAVE, at: waving },
  phew: { length: PHEW, at: wiping },
  bangs: { length: BANGS, at: tidying },
};

export function gestureOf(chance: number): Gesture {
  return GESTURES[Math.min(GESTURES.length - 1, Math.max(0, Math.floor(chance * GESTURES.length)))] ?? "wave";
}

export function gestureLength(gesture: Gesture): number {
  return TOTTER + DOING[gesture].length;
}

/// Where she rests, a while into finding her balance and then doing it, with the hand nearer the
/// middle of the screen, in this take of it.
export function gesturing(gesture: Gesture, w: number, screen: Screen, take: Take = STEADY): Placement {
  const toward = Math.sign(screen.width / 2 - screen.rest.x) || -1;
  const { length, at } = DOING[gesture];
  const doing = Math.min(length, w - TOTTER);
  const stance = w < TOTTER ? tottering(Math.max(0, w), toward) : taken(at(paced(doing, length, take), toward), doing, length, take);
  return { ...screen.rest, ...stance, standing: true, whole: true, holds: null };
}
