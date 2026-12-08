import type { MMD } from "@moeru/three-mmd";
import { closedAt, nextBlink, over, type Blink } from "@/avatar/blink";
import { avatarChoice, modelToDraw, modelUrl, ORB, type Choice } from "@/avatar/choice";
import { LIMP, STILL } from "@/avatar/body";
import { settling } from "@/avatar/ease";
import { cornerOf, entering, entranceLength, gestureOf, PULL_AT, resting, takeOf, type Corner, type Edge, type Gesture, type Placement, type Screen, type Take } from "@/avatar/entrance";
import { faceMorphs } from "@/avatar/face";
import { disposeFigure, loadFigureWithin, settle, spanOf } from "@/avatar/figure";
import { gripped, UNMOVED, type Moved } from "@/avatar/grip";
import { leaving } from "@/avatar/leaving";
import { CLOSED, mouthStep, vowelsOf, type Mouth } from "@/avatar/mouth";
import { blendPose, poseAt, type Pose, type Voice } from "@/avatar/pose";
import { restingRect, type Rect } from "@/avatar/rest";
import { rigOf, type Rig } from "@/avatar/rig";
import { makeStage, showFrame } from "@/avatar/stage";
import { STOOD, standingAt, stood, type Standing } from "@/avatar/standing";
import { STILLED, swayed, type Sway } from "@/avatar/sway";
import { restingFeet, viewOf, worldOf, type View } from "@/avatar/view";
import { command, insideTauri, on } from "@/island/channels";

const SETTLE = 4;
/// A model's own file is read in well under a second; one that takes this long is not coming.
const LOAD_LIMIT = 30_000;
/// For a model with no wrist bones, about where a raised left hand reaches, out from her middle and
/// up above her head.
const HAND = { x: 0.11, y: 1.06 };
/// Landed, her hair swings on past her own frame for a moment, so the whole screen stays hers this long.
const SWAYING = 1500;

const canvas = document.getElementById("figure") as HTMLCanvasElement;
const stage = makeStage(canvas);

interface Figure {
  mmd: MMD;
  rig: Rig;
  view: View;
  /// The top of her head above her feet, and where her left hand is held straight up, in her own units.
  top: number;
  hand: { x: number; y: number };
  url: string;
  name: string;
}

/// What she is doing: nowhere to be seen, coming in from a corner to do something once she is
/// down, standing where she rests, or jumping off the screen. A summons brings her in; its end
/// sends her off.
type Act =
  | { kind: "away" }
  | { kind: "entering"; since: number; corner: Corner; gesture: Gesture; take: Take; pulled: boolean }
  | { kind: "resting"; since: number }
  | { kind: "leaving"; since: number; from: Placement };

let clear: Rect = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
let choice: Choice = ORB;
let figure: Figure | undefined;
let pending: { url: string } | undefined;
let act: Act = { kind: "away" };
let summoned = false;
let placed: Placement | undefined;
let edge: Edge | undefined;
let voice: Voice = "idle";
let energy = 0;

let pose: Pose = poseAt(0, "idle", 0);
let settled = 0;
let standing: Standing = STOOD;
let sway: Sway = STILLED;
let moved: Moved = UNMOVED;
let blink: Blink = nextBlink(0);
let mouth: Mouth = CLOSED;
let running = false;
let last = 0;

/// Outside the app the model is named in the page's address, so she can be looked at in a browser.
function wanted(): string | undefined {
  if (!insideTauri()) return new URLSearchParams(window.location.search).get("model") ?? undefined;
  const model = modelToDraw(choice);
  return model ? modelUrl(model) : undefined;
}

/// Named, so a failure is put down to the model that failed and not to one chosen since.
function report(name: string, failure: unknown): void {
  const reason = failure instanceof Error ? failure.message : String(failure);
  void command("avatar_failed", { model: name, reason });
}

/// Once, as she gets hold of the island: it waits in a peek until she does.
function pull(): void {
  void command("avatar_pull");
}

/// The screen as she moves over it, at the scale she rests at.
function screenOf(one: Figure): { screen: Screen; rest: Rect; scale: number } {
  const rest = restingRect(clear, one.view.width / one.view.height);
  const scale = rest.height / one.view.height;
  const hand = { x: one.hand.x * scale, y: one.hand.y * scale };
  const screen = { width: window.innerWidth, height: window.innerHeight, rest: restingFeet(rest), tall: one.top * scale, hand };
  return { screen, rest, scale };
}

/// Until the island says where its edge is, it is taken to be at the notch, the menu bar's depth.
function edgeNow(): Edge {
  return edge ?? { x: window.innerWidth / 2, bottom: clear.y };
}

function placementAt(now: number, screen: Screen): Placement | undefined {
  if (act.kind === "away") return undefined;
  if (act.kind === "resting") return { ...resting(screen), whole: now - act.since < SWAYING || standing.idle.doing !== null };
  const t = (now - act.since) / 1000;
  if (act.kind === "entering") {
    if (t >= PULL_AT && !act.pulled) {
      act = { ...act, pulled: true };
      pull();
    }
    const at = entering(t, act.corner, screen, edgeNow(), act.gesture, act.take);
    if (t >= entranceLength(act.corner, screen, edgeNow(), act.gesture)) act = { kind: "resting", since: now };
    return at;
  }
  const at = leaving(t, act.from, screen);
  if (!at) {
    act = { kind: "away" };
    canvas.classList.remove("shown");
  }
  return at ?? undefined;
}

function put(one: Figure, at: Placement, rest: Rect, scale: number): void {
  showFrame(stage, canvas, at.whole ? { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight } : rest, scale);
  const feet = worldOf(at, scale);
  one.mmd.mesh.position.set(feet.x, feet.y, 0);
  one.mmd.mesh.rotation.set(0, at.turn, -at.tilt);
  placed = at;
}

function letGo(): void {
  if (!figure) return;
  canvas.classList.remove("shown");
  act = { kind: "away" };
  placed = undefined;
  disposeFigure(figure.mmd);
  figure = undefined;
}

/// From out of sight her hair is settled where she starts, so it does not swing in from where
/// she last was.
function enter(one: Figure): void {
  const corner = cornerOf(Math.random());
  act = { kind: "entering", since: performance.now(), corner, gesture: gestureOf(Math.random()), take: takeOf(Math.random()), pulled: false };
  const { screen, rest, scale } = screenOf(one);
  put(one, entering(0, corner, screen, edgeNow()), rest, scale);
  one.mmd.physics?.reset?.();
  sway = STILLED;
  moved = UNMOVED;
  settled = 0;
  settle(one.mmd, () => one.rig.pose(pose, STILL));
  canvas.classList.add("shown");
  run();
}

function adopt(mmd: MMD, url: string, name: string): void {
  let rig: Rig;
  let view: View;
  let top: number;
  let hand: { x: number; y: number };
  try {
    rig = rigOf(mmd);
    settle(mmd, () => rig.pose(pose, STILL));
    const span = spanOf(mmd);
    view = viewOf(span);
    top = span.top;
    rig.pose(pose, { ...STILL, left: { ...LIMP, raise: 1 } });
    hand = rig.hand() ?? { x: top * HAND.x, y: top * HAND.y };
    rig.pose(pose, STILL);
  } catch (failure) {
    disposeFigure(mmd);
    throw failure;
  }
  // Turned to face the way she goes before she leans, so a turn is about her own upright.
  mmd.mesh.rotation.order = "ZYX";
  stage.scene.add(mmd.mesh);
  figure = { mmd, rig, view, top, hand, url, name };
  // Called while she was still loading, the island was let open at once: she is simply there.
  if (summoned) {
    act = { kind: "resting", since: performance.now() };
    canvas.classList.add("shown");
    run();
  }
}

async function load(url: string, name: string, token: { url: string }): Promise<void> {
  try {
    const mmd = await loadFigureWithin(url, LOAD_LIMIT);
    if (wanted() !== url || figure) disposeFigure(mmd);
    else adopt(mmd, url, name);
  } catch (failure) {
    if (pending === token) report(name, failure);
  } finally {
    if (pending === token) pending = undefined;
  }
}

/// The model wanted now, loaded once however often it is asked for; the one before it let go.
function prepare(): void {
  const url = wanted();
  if (figure && figure.url !== url) letGo();
  if (!url || figure || pending?.url === url) return;
  const token = { url };
  pending = token;
  void load(url, choice.model?.name ?? "", token);
}

function draw(now: number, one: Figure): void {
  const since = (now - last) / 1000;
  const dt = Math.min(0.1, since);
  last = now;
  const t = now / 1000;
  const { screen, rest, scale } = screenOf(one);
  const at = placementAt(now, screen);
  if (!at) return;
  const { mmd, rig } = one;
  mmd.beforeUpdate();
  put(one, at, rest, scale);
  pose = blendPose(pose, poseAt(t, voice, energy), 1 - Math.exp(-dt * SETTLE));
  sway = swayed(sway, at, screen.tall, since);
  settled = settling(settled, act.kind === "resting", dt);
  standing = stood(standing, t, dt, voice, act.kind === "resting" ? settled : 0, Math.random);
  const held = standingAt(standing, at, t, settled, screen);
  rig.pose(pose, held.body, sway.lean);
  moved = gripped(moved, mmd.mesh, rig, at, scale, dt);
  mmd.mesh.updateMatrixWorld(true);
  mmd.update(dt);
  if (over(t, blink)) blink = nextBlink(t);
  mouth = mouthStep(mouth, energy, voice === "speaking", dt);
  rig.morphs(faceMorphs(held.face, closedAt(t, blink), vowelsOf(mouth, t)));
  stage.renderer.render(stage.scene, stage.camera);
}

function frame(now: number): void {
  if (!figure || act.kind === "away") {
    running = false;
    return;
  }
  try {
    draw(now, figure);
  } catch (failure) {
    // A model that cannot be drawn would otherwise stand frozen; the icosahedron takes over.
    running = false;
    act = { kind: "away" };
    canvas.classList.remove("shown");
    report(figure.name, failure);
    return;
  }
  requestAnimationFrame(frame);
}

/// Starting again, she is felt from where she now is, not from where she last went out of sight.
function run(): void {
  if (running) return;
  running = true;
  sway = STILLED;
  last = performance.now();
  requestAnimationFrame(frame);
}

function show(): void {
  summoned = true;
  if (figure && wanted()) return enter(figure);
  // With nothing to come in, the island is not kept waiting for her.
  if (wanted()) pull();
  prepare();
}

function hide(): void {
  summoned = false;
  if (act.kind !== "entering" && act.kind !== "resting") return;
  if (placed) {
    act = { kind: "leaving", since: performance.now(), from: placed };
    return;
  }
  act = { kind: "away" };
  canvas.classList.remove("shown");
}

function chosen(now: Choice): void {
  choice = now;
  prepare();
}

async function start(): Promise<void> {
  // Listened for before the first answers are asked for, and what is told meanwhile is newer.
  let toldScreen = false;
  let toldChoice = false;
  await on<Rect>("avatar:screen", (now) => {
    toldScreen = true;
    clear = now;
  });
  await on<Choice>("avatar:choice", (now) => {
    toldChoice = true;
    chosen(now);
  });
  await on<Rect>("avatar:island", (shape) => {
    edge = { x: shape.x + shape.width / 2, bottom: shape.y + shape.height };
  });
  await on("island:summon", show);
  await on("island:dismiss", hide);
  await on<Voice>("orb:state", (now) => (voice = now));
  await on<number>("orb:energy", (now) => (energy = now));
  const [screen, first] = await Promise.all([command<Rect>("avatar_screen"), avatarChoice()]);
  if (!toldScreen && screen && screen.width > 0) clear = screen;
  // Loaded ahead of the first summons, so she appears the moment she is called.
  if (!toldChoice) chosen(first);
  if (!insideTauri()) {
    window.addEventListener("resize", () => (clear = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight }));
    show();
  }
}

void start();
