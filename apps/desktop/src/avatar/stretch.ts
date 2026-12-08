import { LEVEL, LIMP, STILL, type Arm, type Body } from "./body.ts";
import { mixFace, PLAIN } from "./face.ts";
import { GLAD, SPENT } from "./faces.ts";
import { smooth } from "./flight.ts";
import { lifting } from "./lift.ts";
import { dropped, there } from "./pace.ts";
import type { Stance } from "./placement.ts";

/// Each part of it begins before the one before is done, so it is one movement and not a row of
/// them: her arms set off as she is still gathering, she is rising onto her toes and leaning as
/// they arrive, and they are coming down before she is upright again.
export const STRETCH = 5;
const GATHER = [0.05, 0.45, 1.1] as const;
const UP = [0.4, 1.85] as const;
const RISES = [0.95, 2.0] as const;
const OVER = [1.45, 2.35, 3.05] as const;
const BACK = [2.6, 3.1, 3.75] as const;
const DOWN = [3.1, 4.35] as const;
const SINKS = [2.95, 3.9] as const;
/// Her hands are drawn before her only once they are round from behind her, between these times,
/// so a forearm is not pulled forward through her hip.
const ROUND = [0.45, 0.85] as const;
/// One arm sets off this long after the other, so they do not go up as a pair.
const AFTER = 0.12;

/// She gathers herself, her shoulders up and her hands before her, swings both arms up over her
/// head and goes up on her toes with her back arched, leans to one side and a little to the other,
/// and lets them drop with a breath out.
export function stretching(w: number): Stance {
  const gather = there(...GATHER, w);
  const taut = smooth(RISES[0], RISES[1], w) * (1 - smooth(SINKS[0], SINKS[1], w));
  const over = there(...OVER, w) - 0.5 * there(...BACK, w);
  const out = there(DOWN[0] + 0.35, DOWN[1], STRETCH - 0.1, w);
  const round = smooth(ROUND[0], ROUND[1], w);
  const arm = (late: number, more: number): Arm => {
    const [lift, fall] = [lifting(UP[0] + late, UP[1] + late, w), dropped(DOWN[0] + late, DOWN[1], w)];
    const up = lift.up * (1 - fall);
    const rising = 4 * lift.up * (1 - lift.up);
    return {
      ...LIMP,
      raise: 0.96 * up,
      swing: 0.35 * gather * round * (1 - up) + 0.5 * rising - 0.15 * out,
      bend: 0.45 * gather * round * (1 - up) + 0.7 * lift.elbow + 0.55 * 4 * fall * (1 - fall) + 0.12 * taut,
      flex: 0.2 * gather + 0.55 * lift.wrist - 0.5 * taut,
      grip: 0.3 * lift.wrist,
      shrug: 0.5 * gather * (1 - up) + 0.25 * lift.shoulder + 0.5 * taut * more,
      splay: 0.2 * taut,
    };
  };
  const body: Body = {
    ...STILL,
    bow: 0.09 * gather - 0.13 * taut + 0.14 * out,
    side: 0.14 * over,
    twist: 0.07 * gather - 0.05 * over,
    shift: 0.25 * gather - 0.3 * over,
    toes: 0.5 * taut,
    crouch: 0.07 * gather + 0.08 * out,
    head: { ...LEVEL, nod: 0.1 * gather - 0.16 * taut + 0.12 * out, tilt: -0.07 * gather + 0.08 * there(OVER[0] + 0.15, OVER[1] + 0.2, OVER[2] + 0.25, w) },
    left: arm(0, 1),
    right: arm(AFTER, 0.8),
  };
  const face = mixFace(mixFace(mixFace(PLAIN, SPENT, taut), GLAD, out), PLAIN, smooth(STRETCH - 0.5, STRETCH, w));
  return { tilt: 0, turn: 0, body, face };
}
