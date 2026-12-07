export type Mouth = { open: number };

export type Vowel = "あ" | "い" | "う" | "え" | "お";

export const CLOSED: Mouth = { open: 0 };

/// Seconds for the mouth to go most of the way to the voice: quick to open, slower to close, as a
/// jaw is.
const OPENING = 0.03;
const CLOSING = 0.08;
const GAIN = 1.6;

/// The mouth one frame on, following the loudness of her own voice. The microphone's level comes
/// on the same channel while the user speaks, so it moves only while she is the one speaking.
export function mouthStep(mouth: Mouth, energy: number, speaking: boolean, dt: number): Mouth {
  const target = speaking ? Math.min(1, Math.max(0, energy * GAIN)) : 0;
  const rate = target > mouth.open ? OPENING : CLOSING;
  return { open: mouth.open + (target - mouth.open) * (1 - Math.exp(-dt / rate)) };
}

/// The mouth shapes for an opening: mostly open, drifting between rounder and wider so that it is
/// never one shape held for a whole sentence.
export function vowelsOf(mouth: Mouth, t: number): Record<Vowel, number> {
  const open = Math.min(1, Math.max(0, mouth.open));
  return {
    あ: open * 0.8,
    い: open * 0.3 * (0.5 + 0.5 * Math.cos(t * 5)),
    う: 0,
    え: 0,
    お: open * 0.35 * (0.5 + 0.5 * Math.sin(t * 7)),
  };
}
