import type { MMD } from "@moeru/three-mmd";
import { Matrix4, Quaternion, Vector3, type Bone } from "three";
import type { Arm } from "@/avatar/body";
import type { Body } from "@/avatar/body";
import { held, type Angles, type Pose } from "@/avatar/pose";
import { UPRIGHT, type Lean } from "@/avatar/sway";

/// The bones a pose moves, by the names every MMD model shares.
const BONES = { upper: "上半身", chest: "上半身2", neck: "首", head: "頭", shoulderL: "左肩", shoulderR: "右肩", armL: "左腕", armR: "右腕" } as const;
/// Her hips, lowered to bend her knees while the legs' IK keeps her feet where they are.
const CENTRE = "センター";
const PELVIS = "下半身";
/// Turned, it turns both her eyes.
const EYES = "両目";
/// Each foot's IK target, at her ankle, and the toe it points her foot at.
const FEET = [
  ["左足ＩＫ", "左つま先ＩＫ"],
  ["右足ＩＫ", "右つま先ＩＫ"],
] as const;

/// How far each control moves her, as a share of her hips' height above her soles: hips lowered
/// for a full crouch, feet drawn up and forward for a full tuck, a foot forward, back or out, and
/// her hips over one foot.
const SINK = 0.45;
const TUCK_UP = 0.6;
const TUCK_FORWARD = 0.2;
const STRIDE = 0.18;
const LIFT = 0.4;
const TRAIL = 0.25;
const APART = 0.12;
const SHIFT = 0.11;
/// With her weight over one foot, her hip is this much higher on that side, in radians.
const CANT = 0.12;
/// Her toes pointed all the way, in radians from standing flat.
const POINT = 0.7;
/// An elbow bent to a right angle.
const BENT = 1.6;
/// Each arm's shoulder, the bone that turns the upper arm on its length, elbow, wrist, and the
/// bone that turns the forearm on its length.
const ARMS = [
  ["左腕", "左腕捩", "左ひじ", "左手首", "左手捩"],
  ["右腕", "右腕捩", "右ひじ", "右手首", "右手捩"],
] as const;
const FRONT = new Vector3(0, 0, 1);
/// Each finger and how far it goes from the middle of her hand as they fan apart, and its joints,
/// curled this far for a fist.
const FINGERS = [
  ["人指", -1],
  ["中指", -0.3],
  ["薬指", 0.4],
  ["小指", 1],
] as const;
const FIST = [
  ["１", 1.2],
  ["２", 1.4],
  ["３", 1.0],
] as const;
/// What she feels moves her spine along its length, half at the waist and half at the chest where
/// a model has one, and her head keeps steadier than her body, so it trails it.
const AT_CHEST = 0.5;
const STEADY = 0.5;

export type Rig = {
  pose(pose: Pose, body: Body, lean?: Lean): void;
  morphs(weights: Record<string, number>): void;
  /// Where a hand is as she is posed now, her left unless told her right, in her world, or nothing
  /// for a model without one.
  hand(left?: boolean): { x: number; y: number } | null;
};

export function rigOf(mmd: MMD): Rig {
  const bones = mmd.mesh.skeleton.bones;
  const named = (name: string): Bone | undefined => bones.find((one) => one.name === name);
  const moved = Object.fromEntries(Object.entries(BONES).map(([part, name]) => [part, named(name)])) as Record<keyof typeof BONES, Bone | undefined>;
  const centre = named(CENTRE);
  const pelvis = named(PELVIS);
  const eyes = named(EYES);
  const madeAt = (name: string): Vector3 | undefined => {
    const index = bones.findIndex((one) => one.name === name);
    const inverse = mmd.mesh.skeleton.boneInverses[index];
    return inverse ? new Vector3().setFromMatrixPosition(new Matrix4().copy(inverse).invert()) : undefined;
  };
  // A foot turns about its ankle, so its toe is told apart from it: pointed, the ankle is lifted
  // by what keeps the toe where it was, as a heel comes up off the ground.
  const [footL, footR] = FEET.map(([ankle, toe]) => {
    const [a, b] = [madeAt(ankle), madeAt(toe)];
    return { bone: named(ankle), toe: a && b ? b.sub(a) : null };
  });
  // An elbow hinges square to the arm's length and to her front, so a bend brings the forearm
  // forward; turning the upper arm out swings that bend out to her side. A wrist bends about her
  // front, and rocks about the same hinge, which her palm faces along.
  const [armL, armR] = ARMS.map(([shoulder, twist, elbow, wrist, roll]) => {
    const [a, b, c] = [madeAt(shoulder), madeAt(elbow), madeAt(wrist)];
    const along = a && b ? b.clone().sub(a).normalize() : null;
    const fore = b && c ? c.clone().sub(b).normalize() : null;
    return { twist: named(twist), elbow: named(elbow), wrist: named(wrist), roll: named(roll), along, fore, hinge: along ? along.clone().cross(FRONT).normalize() : null };
  });
  const fingersOf = (side: string) =>
    FINGERS.flatMap(([finger, fan]) => FIST.map(([joint, curl], k) => ({ bone: named(`${side}${finger}${joint}`), curl, fan: k === 0 ? fan : 0 })));
  const [fingersL, fingersR] = [fingersOf("左"), fingersOf("右")];
  const limb = (arm: Arm, joints: typeof armL, fingers: typeof fingersL, side: number) => {
    if (joints?.along && joints.hinge) {
      joints.twist?.quaternion.setFromAxisAngle(joints.along, -side * arm.twist);
      joints.elbow?.quaternion.setFromAxisAngle(joints.hinge, arm.bend * BENT);
    }
    joints?.wrist?.quaternion.setFromAxisAngle(FRONT, -side * arm.flex);
    if (joints?.hinge) joints.wrist?.quaternion.premultiply(rocked.setFromAxisAngle(joints.hinge, arm.wag));
    if (joints?.fore) joints.roll?.quaternion.setFromAxisAngle(joints.fore, -side * arm.roll);
    for (const { bone, curl, fan } of fingers) {
      bone?.quaternion.setFromAxisAngle(FRONT, -side * arm.grip * curl);
      if (fan && joints?.hinge) bone?.quaternion.premultiply(rocked.setFromAxisAngle(joints.hinge, fan * arm.splay));
    }
  };
  const dictionary = mmd.mesh.morphTargetDictionary ?? {};
  const influences = mmd.mesh.morphTargetInfluences ?? [];

  const placed = [centre, footL?.bone, footR?.bone].filter((bone): bone is Bone => bone !== undefined);
  const rest = new Map(placed.map((bone) => [bone, bone.position.clone()]));
  const legs = centre ? Math.max(1, centre.position.y) : 1;
  const at = new Vector3();
  const rocked = new Quaternion();

  const turn = (bone: Bone | undefined, angles: Angles) => bone?.rotation.set(angles[0], angles[1], angles[2]);
  const shift = (bone: Bone | undefined, x: number, y: number, z: number) => {
    const from = bone && rest.get(bone);
    if (bone && from) bone.position.set(from.x + x * legs, from.y + y * legs, from.z + z * legs);
  };
  // How far an ankle is moved, up and forward as shares of her legs, to turn a foot about its toe.
  const heel = (foot: typeof footL, angle: number): [number, number] => {
    if (!foot?.toe) return [0, 0];
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const { y, z } = foot.toe;
    return [(y - (y * cos - z * sin)) / legs, (z - (y * sin + z * cos)) / legs];
  };
  return {
    pose(pose, body, lean = UPRIGHT) {
      const share = moved.chest ? AT_CHEST : 0;
      const given = (angles: Angles, k: number): Angles => [angles[0] + lean.bend * k, angles[1] + lean.twist * k, angles[2] - lean.side * k];
      const holding = held(pose, body);
      const whole: Angles = [holding.upper[0] + holding.chest[0], holding.upper[1] + holding.chest[1], holding.upper[2] + holding.chest[2]];
      const leaning = { ...holding, upper: given(moved.chest ? holding.upper : whole, 1 - share), chest: given(holding.chest, share), head: given(holding.head, -STEADY) };
      for (const part of Object.keys(moved) as Array<keyof typeof BONES>) turn(moved[part], leaning[part]);
      turn(pelvis, [0, 0, CANT * body.shift]);
      turn(eyes, [body.eyes.nod, body.eyes.turn, 0]);
      limb(body.left, armL, fingersL, 1);
      limb(body.right, armR, fingersR, -1);
      const pointed = body.toes * POINT;
      const [heelUp, heelForward] = heel(footL, pointed);
      shift(centre, body.shift * SHIFT, heelUp - body.crouch * SINK, 0);
      const up = body.tuck * TUCK_UP + heelUp;
      const forward = body.tuck * TUCK_FORWARD + heelForward;
      const out = body.trail * TRAIL;
      const apart = body.apart * APART;
      shift(footL?.bone, out + apart, up + Math.max(0, -body.kick) * LIFT, forward + body.kick * STRIDE);
      shift(footR?.bone, out - apart, up + Math.max(0, body.kick) * LIFT, forward - body.kick * STRIDE);
      footL?.bone?.rotation.set(pointed, 0, 0);
      footR?.bone?.rotation.set(pointed, 0, 0);
    },
    morphs(weights) {
      for (const [name, weight] of Object.entries(weights)) {
        const index = dictionary[name];
        if (index !== undefined) influences[index] = weight;
      }
    },
    hand(left = true) {
      const wrist = (left ? armL : armR)?.wrist;
      if (!wrist) return null;
      mmd.mesh.updateMatrixWorld(true);
      const { x, y } = wrist.getWorldPosition(at);
      return { x, y };
    },
  };
}
