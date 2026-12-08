import { createPhysicsPlugin, PmxObject, type MMD, type PhysicsService } from "@moeru/three-mmd";
import {
  VRMSpringBoneCollider,
  VRMSpringBoneColliderShapeCapsule,
  VRMSpringBoneColliderShapeSphere,
  VRMSpringBoneJoint,
  VRMSpringBoneManager,
  type VRMSpringBoneColliderGroup,
  type VRMSpringBoneColliderShape,
} from "@pixiv/three-vrm-springbone";
import { Euler, Vector3, type Bone } from "three";
import { GRAVITY } from "@/avatar/flight";
import { collides, planOf, STEP, stepped, type BodyOf, type Spring } from "@/avatar/springs";

type Body = PmxObject.RigidBody;

/// How hard a chain is pulled back to how it was made, per second squared for each unit of its
/// length, and how fast its swing dies away, per second. Hair is let swing; clothes keep their cut.
/// The model's joint limits are not kept: hanging, a twin tail rests against them, so a turn of her
/// head moves it as one rod and cracks it out like a whip.
const HAIR = { back: 200, fades: 9 };
const CLOTH = { back: 400, fades: 10 };
/// A spring's end is kept this share of its body's thickness out of what it collides with.
const HIT = 0.5;

const { ShapeType } = PmxObject.RigidBody;

function radiusOf(body: Body): number {
  const [x, y, z] = body.shapeSize;
  return body.shapeType === ShapeType.Box ? Math.min(x, y, z) : x;
}

function bodyOf(body: Body): BodyOf {
  const dynamic = body.physicsMode !== PmxObject.RigidBody.PhysicsMode.FollowBone;
  return { bone: body.boneIndex, dynamic, group: body.collisionGroup, mask: body.collisionMask, radius: radiusOf(body) };
}

/// A body's shape on its bone. A capsule lies along its own y; a box is taken as the capsule along
/// its longest side.
function shapeOf(body: Body, bone: Bone, mmd: MMD): VRMSpringBoneColliderShape {
  const local = (point: Vector3) => bone.worldToLocal(mmd.mesh.localToWorld(point));
  const centre = new Vector3().fromArray(body.shapePosition);
  if (body.shapeType === ShapeType.Sphere) return new VRMSpringBoneColliderShapeSphere({ offset: local(centre), radius: body.shapeSize[0] });
  const [x, y, z] = body.shapeSize;
  const sides = [x, y, z];
  const along = body.shapeType === ShapeType.Capsule ? 1 : sides.indexOf(Math.max(x, y, z));
  const radius = body.shapeType === ShapeType.Capsule ? x : Math.max(...sides.filter((_, k) => k !== along));
  const half = body.shapeType === ShapeType.Capsule ? y / 2 : Math.max(0, Math.max(x, y, z) - radius);
  const axis = new Vector3().setComponent(along, half).applyEuler(new Euler(...body.shapeRotation, "YXZ"));
  return new VRMSpringBoneColliderShapeCapsule({ offset: local(centre.clone().sub(axis)), tail: local(centre.clone().add(axis)), radius });
}

/// Her height from the soles, as she was made, so her hair falls as fast as she does.
function heightOf(mmd: MMD): number {
  const { geometry } = mmd.mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return Math.max(1, geometry.boundingBox?.max.y ?? 1);
}

function jointOf(spring: Spring, bones: Bone[], gravity: number, groups: VRMSpringBoneColliderGroup[]): VRMSpringBoneJoint | undefined {
  const bone = bones[spring.bone];
  const child = bones[spring.child];
  if (!bone || !child) return undefined;
  const length = bone.getWorldPosition(new Vector3()).distanceTo(child.getWorldPosition(new Vector3()));
  const kind = spring.hair ? HAIR : CLOTH;
  const settings = {
    stiffness: kind.back * length * STEP,
    gravityPower: gravity * STEP,
    gravityDir: new Vector3(0, -1, 0),
    dragForce: 1 - Math.exp(-kind.fades * STEP),
    hitRadius: spring.radius * HIT,
  };
  return new VRMSpringBoneJoint(bone, child, settings, groups);
}

/// The model's own physics as springs: every bone its rigid bodies move swings in her world, so
/// her hair and clothes trail and swing as she moves over the screen, kept out of her body by the
/// bodies that follow her bones.
function springsOf(mmd: MMD): PhysicsService {
  const bones = mmd.mesh.skeleton.bones;
  const made = mmd.pmx.rigidBodies;
  const bodies = made.map(bodyOf);
  const plan = planOf(mmd.pmx.bones.map((bone) => ({ name: bone.name, parent: bone.parentBoneIndex })), bodies);
  mmd.mesh.updateMatrixWorld(true);

  const colliders = plan.colliders.flatMap((index) => {
    const body = made[index];
    const bone = bones[body?.boneIndex ?? -1];
    if (!body || !bone) return [];
    const collider = new VRMSpringBoneCollider(shapeOf(body, bone, mmd));
    bone.add(collider);
    return [{ collider, body: bodies[index]! }];
  });
  const groupsFor = new Map<number, VRMSpringBoneColliderGroup[]>();
  const groupsOf = (spring: Spring) => {
    const known = groupsFor.get(spring.mask);
    if (known) return known;
    const groups = [{ colliders: colliders.filter((one) => collides(spring, one.body)).map((one) => one.collider) }];
    groupsFor.set(spring.mask, groups);
    return groups;
  };

  const gravity = GRAVITY * heightOf(mmd);
  const manager = new VRMSpringBoneManager();
  const springs = plan.springs.flatMap((spring) => jointOf(spring, bones, gravity, groupsOf(spring)) ?? []);
  for (const spring of springs) manager.addJoint(spring);
  mmd.mesh.updateMatrixWorld(true);
  manager.setInitState();

  // Each frame the model puts every bone back as it was made before physics runs, so a frame that
  // takes no step is given the turns the last step left, or its hair would flicker to how it was made.
  const held = springs.map((spring) => spring.bone.quaternion.clone());
  const hold = () => springs.forEach((spring, k) => held[k]?.copy(spring.bone.quaternion));
  let owed = 0;
  return {
    createHelper: <T>() => ({ joints: springs, colliders: colliders.map((one) => one.collider) }) as T,
    dispose: () => {
      for (const { collider } of colliders) collider.removeFromParent();
      for (const spring of springs) manager.deleteJoint(spring);
      owed = 0;
    },
    reset: () => {
      owed = 0;
      manager.reset();
      hold();
    },
    update: (delta) => {
      const next = stepped(owed, delta);
      owed = next.owed;
      if (next.steps === 0) {
        springs.forEach((spring, k) => held[k] && spring.bone.quaternion.copy(held[k]));
        return;
      }
      for (const { collider } of colliders) collider.updateWorldMatrix(false, false);
      for (let k = 0; k < next.steps; k++) manager.update(STEP);
      hold();
    },
  };
}

export const ModelSprings = createPhysicsPlugin("kyuren-springs", springsOf);
