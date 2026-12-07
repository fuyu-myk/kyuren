/// One blink: when it starts, how far the eyelids close, and whether a second follows it.
export type Blink = { at: number; depth: number; twice: boolean };

const CLOSING = 0.06;
const HELD = 0.02;
const OPENING = 0.1;
const LENGTH = CLOSING + HELD + OPENING;
/// From the start of the first of two blinks to the start of the second.
const AGAIN = 0.3;

/// Irregular, as people blink: a blink on a beat is what makes a figure look mechanical.
export function nextBlink(after: number, random: () => number = Math.random): Blink {
  return { at: after + 2.6 + random() * 2.4, depth: random() < 0.25 ? 0.55 : 1, twice: random() < 0.25 };
}

function once(since: number, depth: number): number {
  if (since < 0 || since >= LENGTH) return 0;
  if (since < CLOSING) return (since / CLOSING) * depth;
  if (since < CLOSING + HELD) return depth;
  return (1 - (since - CLOSING - HELD) / OPENING) * depth;
}

/// How closed the eyes are, 0 open to 1 shut.
export function closedAt(t: number, blink: Blink): number {
  const first = once(t - blink.at, blink.depth);
  return blink.twice ? Math.max(first, once(t - blink.at - AGAIN, blink.depth)) : first;
}

export function over(t: number, blink: Blink): boolean {
  return t >= blink.at + (blink.twice ? AGAIN : 0) + LENGTH;
}
