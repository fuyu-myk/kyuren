import { smooth } from "./flight.ts";

/// How far an arm is up between two times, and how much its shoulder, elbow and wrist give on
/// the way, each rising to its most and back to nothing.
export type Lift = { up: number; shoulder: number; elbow: number; wrist: number };

/// An arm swung up and not hoisted: her shoulder goes first, her elbow is still unfolding as her
/// arm arrives and her hand trails after that, so it goes up like a rope and not a rod. Each joint
/// sets off and arrives this far behind the arm, as parts of the time the arm takes.
const SHOULDER = [-0.12, -0.15] as const;
const ELBOW = [0.08, 0.22] as const;
const WRIST = [0.2, 0.45] as const;

const arc = (k: number) => 4 * k * (1 - k);

export function lifting(from: number, to: number, w: number): Lift {
  const span = to - from;
  const along = ([sets, arrives]: readonly [number, number]) => smooth(from + sets * span, to + arrives * span, w);
  return { up: smooth(from, to, w), shoulder: arc(along(SHOULDER)), elbow: arc(along(ELBOW)), wrist: arc(along(WRIST)) };
}
