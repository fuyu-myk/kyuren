import { STILL, type Body } from "./body.ts";
import { PLAIN, type Face } from "./face.ts";
import type { Point } from "./flight.ts";

/// What she has hold of: with her left hand or her right, the point on the screen her hand is kept
/// on, which goes with her until she has caught hold, and how firmly, from not at all (0) as she
/// reaches for it to wholly (1) once it is in her fist.
export type Hold = { left: boolean; at: Point; firm: number };

/// Where she is at a moment, in points from the screen's top left: her feet, how far she leans
/// clockwise from upright, how far she has turned to face the screen's right, how she holds
/// herself, her face, whether her feet are on the ground, whether she needs the whole screen to
/// move over or only the frame she rests in, and what she has hold of.
export type Placement = { x: number; y: number; tilt: number; turn: number; body: Body; face: Face; standing: boolean; whole: boolean; holds: Hold | null };

/// How she holds herself where she stands: her lean, her turn, her body and her face.
export type Stance = Pick<Placement, "tilt" | "turn" | "body" | "face">;

/// The screen she moves over: its size, where her feet rest, how tall she stands, and where her left
/// hand is when held straight up, from her feet, toward her left and upward.
export type Screen = { width: number; height: number; rest: Point; tall: number; hand: Point };

/// The middle of the island's bottom edge, which she hangs from to pull it open.
export type Edge = { x: number; bottom: number };

export function resting(screen: Screen): Placement {
  return { ...screen.rest, tilt: 0, turn: 0, body: STILL, face: PLAIN, standing: true, whole: false, holds: null };
}
