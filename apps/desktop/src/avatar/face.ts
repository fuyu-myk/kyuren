import type { Vowel } from "./mouth.ts";

/// How her face is, each from none (0) to all (1): smiling, laughing with her eyes shut, startled
/// wide-eyed with her brows up, set on what she is doing, her mouth open, winking, and letting out
/// a breath, her eyes shut, her brows eased and her lips pursed.
export type Face = { smile: number; laugh: number; surprise: number; effort: number; open: number; wink: number; relief: number };

export const PLAIN: Face = { smile: 0, laugh: 0, surprise: 0, effort: 0, open: 0, wink: 0, relief: 0 };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function mixFace(a: Face, b: Face, k: number): Face {
  return {
    smile: mix(a.smile, b.smile, k),
    laugh: mix(a.laugh, b.laugh, k),
    surprise: mix(a.surprise, b.surprise, k),
    effort: mix(a.effort, b.effort, k),
    open: mix(a.open, b.open, k),
    wink: mix(a.wink, b.wink, k),
    relief: mix(a.relief, b.relief, k),
  };
}

/// The morphs every MMD model shares for each, and the mouth corners some models add to a smile.
const MORPHS: Record<Exclude<keyof Face, "open">, string[]> = {
  smile: ["にこり", "口角上げ左", "口角上げ右"],
  laugh: ["笑い"],
  surprise: ["びっくり", "上"],
  effort: ["キリッ", "真面目"],
  wink: ["ウィンク"],
  relief: ["困る"],
};

const clamped = (x: number) => Math.min(1, Math.max(0, x));

/// Her face as morph weights, shown as strongly as told, with her blink and her voice's vowels: her
/// eyes are shut by a breath let out as by a blink, but not while a laugh or a wink has shut them,
/// and her mouth is as open, and her lips as pursed, as the more of her face and her voice.
export function faceMorphs(face: Face, closed: number, vowels: Partial<Record<Vowel, number>>, strength = 1): Record<string, number> {
  const weights: Record<string, number> = { ...vowels };
  for (const [part, names] of Object.entries(MORPHS) as Array<[keyof typeof MORPHS, string[]]>) {
    for (const name of names) weights[name] = clamped(face[part] * strength);
  }
  weights.あ = Math.max(vowels.あ ?? 0, clamped(face.open * strength));
  weights.う = Math.max(vowels.う ?? 0, clamped(face.relief * strength));
  weights.まばたき = clamped(Math.max(closed, face.relief * strength) * (1 - clamped(Math.max(face.laugh, face.wink) * strength)));
  return weights;
}
