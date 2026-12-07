import type { MMD } from "@moeru/three-mmd";
import { closedAt, nextBlink, over, type Blink } from "@/avatar/blink";
import { avatarChoice, modelToDraw, modelUrl, ORB, type Choice } from "@/avatar/choice";
import { disposeFigure, loadFigureWithin, settle, spanOf } from "@/avatar/figure";
import { CLOSED, mouthStep, vowelsOf, type Mouth } from "@/avatar/mouth";
import { blendPose, poseAt, type Pose, type Voice } from "@/avatar/pose";
import { restingRect, type Rect } from "@/avatar/rest";
import { rigOf, type Rig } from "@/avatar/rig";
import { frameFigure, makeStage } from "@/avatar/stage";
import { viewOf, type View } from "@/avatar/view";
import { command, insideTauri, on } from "@/island/channels";

const SETTLE = 4;
/// As long as the canvas takes to fade, after which nothing more is drawn.
const FADING = 200;
/// A model's own file is read in well under a second; one that takes this long is not coming.
const LOAD_LIMIT = 30_000;

const canvas = document.getElementById("figure") as HTMLCanvasElement;
const stage = makeStage(canvas);

interface Figure {
  mmd: MMD;
  rig: Rig;
  view: View;
  url: string;
  name: string;
}

let clear: Rect = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
let choice: Choice = ORB;
let figure: Figure | undefined;
let pending: { url: string } | undefined;
let summoned = false;
let hiddenAt = 0;
let voice: Voice = "idle";
let energy = 0;

let pose: Pose = poseAt(0, "idle", 0);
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

function layout(): void {
  if (figure) frameFigure(stage, canvas, restingRect(clear, figure.view.width / figure.view.height), figure.view);
}

function letGo(): void {
  if (!figure) return;
  canvas.classList.remove("shown");
  disposeFigure(figure.mmd);
  figure = undefined;
}

function appear(): void {
  canvas.classList.add("shown");
  run();
}

function adopt(mmd: MMD, url: string, name: string): void {
  let rig: Rig;
  let view: View;
  try {
    rig = rigOf(mmd);
    settle(mmd, () => rig.pose(pose));
    view = viewOf(spanOf(mmd));
  } catch (failure) {
    disposeFigure(mmd);
    throw failure;
  }
  stage.scene.add(mmd.mesh);
  figure = { mmd, rig, view, url, name };
  layout();
  if (summoned) appear();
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

function draw(now: number, { mmd, rig }: Figure): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  mmd.beforeUpdate();
  pose = blendPose(pose, poseAt(t, voice, energy), 1 - Math.exp(-dt * SETTLE));
  rig.pose(pose);
  mmd.update(dt);
  if (over(t, blink)) blink = nextBlink(t);
  mouth = mouthStep(mouth, energy, voice === "speaking", dt);
  rig.morphs({ まばたき: closedAt(t, blink), ...vowelsOf(mouth, t) });
  stage.renderer.render(stage.scene, stage.camera);
}

function frame(now: number): void {
  if (!figure || (!summoned && now - hiddenAt > FADING)) {
    running = false;
    return;
  }
  try {
    draw(now, figure);
  } catch (failure) {
    // A model that cannot be drawn would otherwise stand frozen; the icosahedron takes over.
    running = false;
    canvas.classList.remove("shown");
    report(figure.name, failure);
    return;
  }
  requestAnimationFrame(frame);
}

function run(): void {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function show(): void {
  summoned = true;
  if (figure) appear();
  else prepare();
}

function hide(): void {
  summoned = false;
  hiddenAt = performance.now();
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
    layout();
  });
  await on<Choice>("avatar:choice", (now) => {
    toldChoice = true;
    chosen(now);
  });
  await on("island:summon", show);
  await on("island:dismiss", hide);
  await on<Voice>("orb:state", (now) => (voice = now));
  await on<number>("orb:energy", (now) => (energy = now));
  const [screen, first] = await Promise.all([command<Rect>("avatar_screen"), avatarChoice()]);
  if (!toldScreen && screen && screen.width > 0) {
    clear = screen;
    layout();
  }
  // Loaded ahead of the first summons, so she appears the moment she is called.
  if (!toldChoice) chosen(first);
  if (!insideTauri()) {
    window.addEventListener("resize", () => {
      clear = { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };
      layout();
    });
    show();
  }
}

void start();
