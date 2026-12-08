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
import { Euler, Object3D, Vector3, type Bone } from "three";
import { GRAVITY } from "@/avatar/flight";
import { carried, collides, felt, planOf, STEP, stepper, swingOf, TUNED, type BodyOf, type BoneOf, type Carried, type Kind, type Spring, type Tuning } from "@/avatar/springs";

type Body = PmxObject.RigidBody;

/// A spring's end is kept this share of its body's thickness out of what it collides with.
const HIT = 0.5;
/// Faster than this many of her heights a second, she has jumped from one place to another.
const FASTEST = 15;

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

/// Her height from the soles, as she was made, so what she feels is in her own measure.
function heightOf(mmd: MMD): number {
  const { geometry } = mmd.mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return Math.max(1, geometry.boundingBox?.max.y ?? 1);
}

/// The model's joint limits are not kept: hanging, a twin tail rests against them, so a turn of her
/// head would move it as one rod and crack it out like a whip. A chain swings in the frame of the
/// bone it hangs from, so its swing dies against that bone and not against the air, and her crouch
/// or a flip does not leave it behind.
function jointOf(spring: Spring, bones: Bone[], groups: VRMSpringBoneColliderGroup[], anchor: Object3D): VRMSpringBoneJoint | undefined {
  const bone = bones[spring.bone];
  const child = bones[spring.child];
  if (!bone || !child) return undefined;
  const joint = new VRMSpringBoneJoint(bone, child, { hitRadius: spring.radius * HIT }, groups);
  joint.center = anchor;
  return joint;
}

/// How the bone a chain hangs from is moving, and what the chain feels of it.
type Hung = { was: Carried | null; felt: Vector3 };

/// A spring, the bone its chain hangs from and that point, where it pointed from that bone as she
/// was made, and how hard it is pulled back there.
type Joined = { joint: VRMSpringBoneJoint; spring: Spring; anchor: Object3D; hung: Hung; aim: Vector3; pull: number };

function aimOf(bone: Object3D, child: Object3D, anchor: Object3D): Vector3 {
  const from = anchor.worldToLocal(bone.getWorldPosition(new Vector3()));
  return anchor.worldToLocal(child.getWorldPosition(new Vector3())).sub(from).normalize();
}

/// Pulled back as one shape with what it hangs from, not link by link toward the link above: that
/// way each link's lag adds to the next, and a long twin tail rings like a whip for seconds.
function feel(one: Joined, kind: Kind, tuning: Tuning, gravity: number): void {
  const { joint } = one;
  const length = joint.bone.getWorldPosition(new Vector3()).distanceTo(joint.child!.getWorldPosition(new Vector3()));
  const { pull, fades } = swingOf(tuning[kind], length, gravity);
  joint.settings.stiffness = 0;
  joint.settings.dragForce = 1 - Math.exp(-fades * STEP);
  one.pull = pull;
}

const tuners = new WeakMap<MMD, (tuning: Tuning) => void>();

/// Her springs swung as told from now on, for trying how they feel.
export function retune(mmd: MMD, tuning: Tuning): void {
  tuners.get(mmd)?.(tuning);
}

/// The model's own physics as springs: every bone its rigid bodies move swings toward the shape it
/// was made in, held from the bone its chain hangs from, and is kept out of her body by the bodies
/// that follow her bones. Each chain feels how the bone it hangs from is moving, as she leaps,
/// lands, crouches or nods, and as much of her weight as it is told.
function springsOf(mmd: MMD): PhysicsService {
  const bones = mmd.mesh.skeleton.bones;
  const made = mmd.pmx.rigidBodies;
  const bodies = made.map(bodyOf);
  const shape: BoneOf[] = mmd.pmx.bones.map((bone) => ({ name: bone.name, parent: bone.parentBoneIndex, at: bone.position }));
  const plan = planOf(shape, bodies, TUNED.outward);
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

  const height = heightOf(mmd);
  const gravity = GRAVITY * height;
  const manager = new VRMSpringBoneManager();
  const hungs = new Map<Object3D, Hung>();
  const hungOf = (anchor: Object3D): Hung => {
    const known = hungs.get(anchor);
    if (known) return known;
    const hung = { was: null, felt: new Vector3() };
    hungs.set(anchor, hung);
    return hung;
  };
  const joined: Joined[] = plan.springs.flatMap((spring) => {
    const anchor = bones[spring.anchor] ?? mmd.mesh;
    const joint = jointOf(spring, bones, groupsOf(spring), anchor);
    return joint?.child ? [{ joint, spring, anchor, hung: hungOf(anchor), aim: aimOf(joint.bone, joint.child, anchor), pull: 0 }] : [];
  });
  for (const { joint } of joined) manager.addJoint(joint);
  mmd.mesh.updateMatrixWorld(true);
  manager.setInitState();

  let tuning = TUNED;
  const tune = (next: Tuning) => {
    const kinds = new Map(planOf(shape, bodies, next.outward).springs.map((spring) => [spring.bone, spring.kind]));
    for (const one of joined) {
      feel(one, kinds.get(one.spring.bone) ?? one.spring.kind, next, gravity);
      one.joint.colliderGroups = next.collide ? groupsOf(one.spring) : [];
    }
    tuning = next;
  };
  tune(TUNED);
  tuners.set(mmd, tune);

  const springs = stepper(
    joined.map((one) => one.joint.bone.quaternion),
    (steps) => {
      for (const { collider } of colliders) collider.updateWorldMatrix(false, false);
      for (let k = 0; k < steps; k++) manager.update(STEP);
    },
  );
  const carriedTo = new Vector3();
  return {
    createHelper: <T>() => ({ joints: joined.map((one) => one.joint), colliders: colliders.map((one) => one.collider) }) as T,
    dispose: () => {
      for (const { collider } of colliders) collider.removeFromParent();
      for (const { joint } of joined) {
        manager.deleteJoint(joint);
        joint.center = null;
      }
      tuners.delete(mmd);
    },
    reset: () => {
      for (const hung of hungs.values()) hung.was = null;
      manager.reset();
      springs.reset();
    },
    update: (delta) => {
      for (const [anchor, hung] of hungs) {
        hung.was = carried(hung.was, anchor.getWorldPosition(carriedTo).toArray(), delta, FASTEST * height);
        hung.felt.fromArray(felt(hung.was.push, gravity, tuning));
      }
      for (const { joint, anchor, hung, aim, pull } of joined) {
        const toward = joint.settings.gravityDir.copy(aim).transformDirection(anchor.matrixWorld).multiplyScalar(pull).add(hung.felt);
        joint.settings.gravityPower = toward.length() * STEP;
        toward.normalize();
      }
      springs.update(delta);
    },
  };
}

export const ModelSprings = createPhysicsPlugin("kyuren-springs", springsOf);
