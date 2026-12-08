import type { MMD } from "@moeru/three-mmd";
import { Vector3, type Bone } from "three";
import type { Body } from "@/avatar/body";
import { held, type Angles, type Pose } from "@/avatar/pose";
import { UPRIGHT, type Lean } from "@/avatar/sway";

/// The bones a pose moves, by the names every MMD model shares.
const BONES = { upper: "上半身", neck: "首", head: "頭", armL: "左腕", armR: "右腕" } as const;
const ELBOWS = ["左ひじ", "右ひじ"] as const;
const CHEST = "上半身2";
/// Her hips, lowered to bend her knees while the legs' IK keeps her feet where they are.
const CENTRE = "センター";
const FEET = ["左足ＩＫ", "右足ＩＫ"] as const;
const WRIST = "左手首";

/// How far each control moves her, as a share of her hips' height above her soles: hips lowered
/// for a full crouch, feet drawn up and forward for a full tuck, and a foot forward, back or out.
const SINK = 0.45;
const TUCK_UP = 0.6;
const TUCK_FORWARD = 0.2;
const STRIDE = 0.18;
const LIFT = 0.4;
const TRAIL = 0.25;
const APART = 0.12;
/// An elbow fully bent.
const BENT = 1.6;
/// Her upper body gives along her spine, half at the waist and half at the chest where a model has
/// one, and her head keeps steadier than her body, so it trails it.
const AT_CHEST = 0.5;
const STEADY = 0.5;

export type Rig = {
  pose(pose: Pose, body: Body, lean?: Lean): void;
  morphs(weights: Record<string, number>): void;
  /// Where her left hand is as she is posed now, in her world, or nothing for a model without one.
  hand(): { x: number; y: number } | null;
};

export function rigOf(mmd: MMD): Rig {
  const bones = mmd.mesh.skeleton.bones;
  const named = (name: string): Bone | undefined => bones.find((one) => one.name === name);
  const moved = Object.fromEntries(Object.entries(BONES).map(([part, name]) => [part, named(name)])) as Record<keyof Pose, Bone | undefined>;
  const [elbowL, elbowR] = ELBOWS.map(named);
  const chest = named(CHEST);
  const centre = named(CENTRE);
  const [footL, footR] = FEET.map(named);
  const wrist = named(WRIST);
  const dictionary = mmd.mesh.morphTargetDictionary ?? {};
  const influences = mmd.mesh.morphTargetInfluences ?? [];

  const rest = new Map([centre, footL, footR].filter((bone): bone is Bone => bone !== undefined).map((bone) => [bone, bone.position.clone()]));
  const legs = centre ? Math.max(1, centre.position.y) : 1;
  const at = new Vector3();

  const turn = (bone: Bone | undefined, angles: Angles) => bone?.rotation.set(angles[0], angles[1], angles[2]);
  const shift = (bone: Bone | undefined, x: number, y: number, z: number) => {
    const from = bone && rest.get(bone);
    if (bone && from) bone.position.set(from.x + x * legs, from.y + y * legs, from.z + z * legs);
  };
  return {
    pose(pose, body, lean = UPRIGHT) {
      const share = chest ? AT_CHEST : 0;
      const given = (angles: Angles, k: number): Angles => [angles[0] + lean.bend * k, angles[1] + lean.twist * k, angles[2] - lean.side * k];
      const holding = held(pose, body);
      const leaning = { ...holding, upper: given(holding.upper, 1 - share), head: given(holding.head, -STEADY) };
      for (const part of Object.keys(moved) as Array<keyof Pose>) turn(moved[part], leaning[part]);
      turn(chest, given([0, 0, 0], share));
      elbowL?.rotation.set(0, body.left.bend * BENT, 0);
      elbowR?.rotation.set(0, -body.right.bend * BENT, 0);
      shift(centre, 0, -body.crouch * SINK, 0);
      const up = body.tuck * TUCK_UP;
      const forward = body.tuck * TUCK_FORWARD;
      const out = body.trail * TRAIL;
      const apart = body.apart * APART;
      shift(footL, out + apart, up + Math.max(0, -body.kick) * LIFT, forward + body.kick * STRIDE);
      shift(footR, out - apart, up + Math.max(0, body.kick) * LIFT, forward - body.kick * STRIDE);
    },
    morphs(weights) {
      for (const [name, weight] of Object.entries(weights)) {
        const index = dictionary[name];
        if (index !== undefined) influences[index] = weight;
      }
    },
    hand() {
      if (!wrist) return null;
      mmd.mesh.updateMatrixWorld(true);
      const { x, y } = wrist.getWorldPosition(at);
      return { x, y };
    },
  };
}
