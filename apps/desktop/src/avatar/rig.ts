import type { MMD } from "@moeru/three-mmd";
import type { Bone } from "three";
import type { Angles, Pose } from "@/avatar/pose";

/// The bones a pose moves, by the names every MMD model shares.
const BONES = { upper: "上半身", neck: "首", head: "頭", armL: "左腕", armR: "右腕" } as const;

export type Rig = {
  pose(pose: Pose): void;
  morphs(weights: Record<string, number>): void;
};

export function rigOf(mmd: MMD): Rig {
  const bones = mmd.mesh.skeleton.bones;
  const named = (name: string): Bone | undefined => bones.find((one) => one.name === name);
  const moved = Object.fromEntries(Object.entries(BONES).map(([part, name]) => [part, named(name)])) as Record<keyof Pose, Bone | undefined>;
  const dictionary = mmd.mesh.morphTargetDictionary ?? {};
  const influences = mmd.mesh.morphTargetInfluences ?? [];

  const turn = (bone: Bone | undefined, angles: Angles) => bone?.rotation.set(angles[0], angles[1], angles[2]);
  return {
    pose(pose) {
      for (const part of Object.keys(moved) as Array<keyof Pose>) turn(moved[part], pose[part]);
    },
    morphs(weights) {
      for (const [name, weight] of Object.entries(weights)) {
        const at = dictionary[name];
        if (at !== undefined) influences[at] = weight;
      }
    },
  };
}
