import { clamp, smooth } from "./flight.ts";

/// From not at all (0) to wholly (1) between two times, quick to set off and slow to arrive, as a
/// hand put somewhere with care, with no jolt at either end.
export function placed(from: number, to: number, x: number): number {
  return smooth(0, 1, 1 - (1 - clamp((x - from) / (to - from))) ** 2);
}

/// The same, slow to set off and quick to arrive, as an arm let fall.
export function dropped(from: number, to: number, x: number): number {
  return smooth(0, 1, clamp((x - from) / (to - from)) ** 2);
}

/// There by a time and back by a later one, the going quick and the coming back unhurried, each
/// taking its own time.
export function there(from: number, peak: number, to: number, x: number): number {
  return x < peak ? placed(from, peak, x) : 1 - smooth(peak, to, x);
}

/// A number from 0 to 1 that is always the same for the same count and kind, and unlike its
/// neighbours, so what she does at odd moments can be worked out for any time without being kept.
export function chanced(count: number, kind: number): number {
  const x = Math.sin(count * 127.1 + kind * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
