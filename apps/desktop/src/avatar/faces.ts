import { PLAIN, type Face } from "./face.ts";

/// Her face as she comes in: curious peeking out, set on the island as she leaps for it, startled
/// to catch it, laughing as she swings, open-mouthed as she drops, and beaming once down.
export const CURIOUS: Face = { ...PLAIN, smile: 0.6, surprise: 0.3 };
export const INTENT: Face = { ...PLAIN, smile: 0.2, effort: 0.7, open: 0.25 };
export const STARTLED: Face = { ...PLAIN, surprise: 1, open: 0.7 };
export const GLEE: Face = { ...PLAIN, smile: 0.9, laugh: 0.85, open: 0.35 };
export const WHEE: Face = { ...PLAIN, smile: 0.6, surprise: 0.4, open: 0.6 };
export const BEAMING: Face = { ...PLAIN, smile: 1, laugh: 0.3, open: 0.2 };

/// Caught off her balance: a start, her mouth open, still half smiling.
export const OOPS: Face = { ...PLAIN, smile: 0.4, surprise: 0.7, open: 0.45 };

/// Her face for what she does once down: warm as she waves, letting out a breath as she wipes her
/// brow and glad after, her brows up as she looks to her fringe, and her eyes shut in a smile,
/// satisfied with it, after.
export const WARM: Face = { ...PLAIN, smile: 1, laugh: 0.6, open: 0.1 };
export const SPENT: Face = { ...PLAIN, relief: 1 };
export const GLAD: Face = { ...PLAIN, smile: 0.8, laugh: 0.2 };
export const TENDING: Face = { ...PLAIN, surprise: 0.25, open: 0.08 };
export const PLEASED: Face = { ...PLAIN, smile: 1, laugh: 0.85 };

/// Spent, her mouth open on a long breath out; humming along with her eyes shut; and looking a
/// thing over, a little set on it.
export const SIGHING: Face = { ...PLAIN, relief: 0.9, open: 0.35 };
export const HUMMING: Face = { ...PLAIN, smile: 0.7, laugh: 0.8 };
export const STUDYING: Face = { ...PLAIN, effort: 0.25 };
