import type { MMD } from "@moeru/three-mmd";
import { LIMP, STILL } from "@/avatar/body";
import { settling } from "@/avatar/ease";
import { FIDGETS, type Fidget } from "@/avatar/fidget";
import { faceMorphs } from "@/avatar/face";
import { CORNERS, cornerOf, entering, entranceLength, GESTURES, gestureOf, PULL_AT, resting, takeOf, type Corner, type Edge, type Gesture, type Placement, type Screen, type Take } from "@/avatar/entrance";
import { loadFigureWithin, settle, spanOf } from "@/avatar/figure";
import { gripped, UNMOVED, type Moved } from "@/avatar/grip";
import { buttons, choice, section, slider, toggle } from "@/avatar/lab/knobs";
import { leaving } from "@/avatar/leaving";
import { retune } from "@/avatar/physics";
import { blendPose, poseAt, type Pose, type Voice } from "@/avatar/pose";
import { restingRect, type Rect } from "@/avatar/rest";
import { rigOf, type Rig } from "@/avatar/rig";
import { makeStage, showFrame } from "@/avatar/stage";
import { STOOD, standingAt, stood, type Standing } from "@/avatar/standing";
import { TUNED, type Feel, type Tuning } from "@/avatar/springs";
import { STILLED, SWAYING, swayed, type Sway, type SwayFeel } from "@/avatar/sway";
import { restingFeet, viewOf, worldOf, type View } from "@/avatar/view";

/// Everything the playground lets be changed, kept between visits.
type Settings = { springs: Tuning; sway: SwayFeel; expression: number; speed: number };
const DEFAULTS: Settings = { springs: TUNED, sway: SWAYING, expression: 1, speed: 1 };
const KEPT = "kyuren-avatar-lab";

/// The island on a screen 982 points tall: peeking, and open, and how it grows once pulled.
const ISLAND = { peek: 38, open: 236, peekWidth: 200, openWidth: 800, tall: 982 };
const GROWS = { omega: Math.sqrt(158), damping: 18.1 / (2 * Math.sqrt(158)) };
const MENU = 24;
const SETTLE = 4;
const VOICES: Voice[] = ["idle", "listening", "thinking", "speaking"];
const LOOP = { resting: 11, voiceEvery: 2.5, away: 1 };

type Act =
  | { kind: "away"; since: number }
  | { kind: "entering"; since: number; corner: Corner; gesture: Gesture; take: Take }
  | { kind: "resting"; since: number }
  | { kind: "leaving"; since: number; from: Placement };

type Figure = { mmd: MMD; rig: Rig; view: View; top: number; hand: { x: number; y: number } };

const area = document.getElementById("screen") as HTMLElement;
const canvas = document.getElementById("figure") as HTMLCanvasElement;
const island = document.getElementById("island") as HTMLElement;
const outline = document.getElementById("frame") as HTMLElement;
const panel = document.getElementById("panel") as HTMLElement;
const status = document.getElementById("status") as HTMLElement;
const stage = makeStage(canvas);

/// What was kept, where it still fits what the page asks for now, so a value missing or of another
/// kind, from an older page, is the default and not NaN through her bones.
function fitted<T>(made: T, saved: unknown): T {
  if (typeof made === "number") return (typeof saved === "number" && Number.isFinite(saved) ? saved : made) as T;
  if (typeof made !== "object" || made === null) return (typeof saved === typeof made ? saved : made) as T;
  const from = typeof saved === "object" && saved !== null ? (saved as Record<string, unknown>) : {};
  return Object.fromEntries(Object.entries(made).map(([key, value]) => [key, fitted(value, from[key])])) as T;
}

function kept(): Settings {
  try {
    return fitted(DEFAULTS, JSON.parse(localStorage.getItem(KEPT) ?? "null"));
  } catch {
    return DEFAULTS;
  }
}

let settings = kept();
let figure: Figure | undefined;
let act: Act = { kind: "away", since: 0 };
let clock = 0;
let last = performance.now();
let voice: Voice = "idle";
let looping = true;
let framed = true;
let corner: Corner | "random" = "random";
let gesture: Gesture | "random" = "random";
let pose: Pose = poseAt(0, "idle", 0);
let settled = 0;
let standing: Standing = STOOD;
let asked: Fidget | undefined;
let sway: Sway = STILLED;
let moved: Moved = UNMOVED;

function screenOf(one: Figure): { screen: Screen; rest: Rect; scale: number; whole: Rect } {
  const whole = { x: 0, y: 0, width: area.clientWidth, height: area.clientHeight };
  const rest = restingRect({ x: 0, y: MENU, width: whole.width, height: whole.height - MENU }, one.view.width / one.view.height);
  const scale = rest.height / one.view.height;
  const hand = { x: one.hand.x * scale, y: one.hand.y * scale };
  return { screen: { width: whole.width, height: whole.height, rest: restingFeet(rest), tall: one.top * scale, hand }, rest, scale, whole };
}

/// The island's bottom edge and width, as it peeks, grows once she pulls, and folds as she leaves.
function islandNow(): { edge: Edge; width: number } {
  const k = area.clientHeight / ISLAND.tall;
  const x = area.clientWidth / 2;
  const at = (open: number) => ({
    edge: { x, bottom: k * (ISLAND.peek + (ISLAND.open - ISLAND.peek) * open) },
    width: k * (ISLAND.peekWidth + (ISLAND.openWidth - ISLAND.peekWidth) * open),
  });
  if (act.kind === "resting") return at(1);
  if (act.kind !== "entering") return at(0);
  const s = clock - act.since - PULL_AT;
  if (s <= 0) return at(0);
  const { omega, damping } = GROWS;
  const turning = omega * Math.sqrt(1 - damping * damping);
  return at(1 - Math.exp(-damping * omega * s) * (Math.cos(turning * s) + ((damping * omega) / turning) * Math.sin(turning * s)));
}

function put(one: Figure, at: Placement, whole: Rect, scale: number): void {
  showFrame(stage, canvas, whole, scale);
  const feet = worldOf(at, scale);
  one.mmd.mesh.position.set(feet.x, feet.y, 0);
  one.mmd.mesh.rotation.set(0, at.turn, -at.tilt);
}

function enter(): void {
  if (!figure) return;
  const from = corner === "random" ? cornerOf(Math.random()) : corner;
  act = { kind: "entering", since: clock, corner: from, gesture: gesture === "random" ? gestureOf(Math.random()) : gesture, take: takeOf(Math.random()) };
  const { screen, scale, whole } = screenOf(figure);
  put(figure, entering(0, from, screen, islandNow().edge), whole, scale);
  figure.mmd.physics?.reset?.();
  sway = STILLED;
  moved = UNMOVED;
  settled = 0;
  settle(figure.mmd, () => figure?.rig.pose(pose, STILL));
  voice = "idle";
}

function leave(): void {
  if (!figure || (act.kind !== "resting" && act.kind !== "entering")) return;
  const { screen } = screenOf(figure);
  const from = act.kind === "resting" ? resting(screen) : entering(clock - act.since, act.corner, screen, islandNow().edge, act.gesture, act.take);
  act = { kind: "leaving", since: clock, from };
}

function placement(one: Figure): Placement | null {
  const { screen } = screenOf(one);
  const t = clock - act.since;
  if (act.kind === "away") return null;
  if (act.kind === "resting") return resting(screen);
  if (act.kind === "entering") {
    const edge = islandNow().edge;
    if (t >= entranceLength(act.corner, screen, edge, act.gesture)) {
      act = { kind: "resting", since: clock };
      return resting(screen);
    }
    return entering(t, act.corner, screen, edge, act.gesture, act.take);
  }
  const at = leaving(t, act.from, screen);
  if (!at) act = { kind: "away", since: clock };
  return at;
}

/// Left looping, she comes in, rests while Kyuren listens, thinks and speaks, and goes, over again.
function play(): void {
  if (!looping) return;
  const t = clock - act.since;
  if (act.kind === "away" && t > LOOP.away) enter();
  if (act.kind === "resting") {
    voice = VOICES[Math.floor(t / LOOP.voiceEvery) % VOICES.length] ?? "idle";
    if (t > LOOP.resting) {
      voice = "idle";
      leave();
    }
  }
}

function draw(now: number): void {
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  const dt = real * settings.speed;
  clock += dt;
  if (figure) {
    play();
    const one = figure;
    const { screen, rest, scale, whole } = screenOf(one);
    const at = placement(one);
    canvas.style.visibility = at ? "visible" : "hidden";
    if (at) {
      one.mmd.beforeUpdate();
      put(one, at, whole, scale);
      const energy = voice === "speaking" ? 0.5 + 0.5 * Math.sin(clock * 9) : 0;
      pose = blendPose(pose, poseAt(clock, voice, energy), 1 - Math.exp(-dt * SETTLE));
      sway = swayed(sway, at, screen.tall, dt, settings.sway);
      settled = settling(settled, act.kind === "resting", dt);
      standing = stood(standing, clock, dt, voice, act.kind === "resting" ? settled : 0, Math.random, asked);
      if (standing.idle.doing === asked) asked = undefined;
      const held = standingAt(standing, at, clock, settled, screen);
      one.rig.pose(pose, held.body, sway.lean);
      moved = gripped(moved, one.mmd.mesh, one.rig, at, scale, dt);
      one.mmd.mesh.updateMatrixWorld(true);
      one.mmd.update(dt);
      one.rig.morphs(faceMorphs(held.face, 0, {}, settings.expression));
      stage.renderer.render(stage.scene, stage.camera);
    }
    Object.assign(outline.style, { left: `${rest.x}px`, top: `${rest.y}px`, width: `${rest.width}px`, height: `${rest.height}px`, display: framed ? "block" : "none" });
    const { edge, width } = islandNow();
    Object.assign(island.style, { left: `${edge.x - width / 2}px`, width: `${width}px`, height: `${edge.bottom}px` });
    status.textContent = `${act.kind}${act.kind === "resting" ? `, ${voice}` : ""}`;
  }
  requestAnimationFrame(draw);
}

function save(next: Settings): void {
  settings = next;
  localStorage.setItem(KEPT, JSON.stringify(next));
  if (figure) retune(figure.mmd, next.springs);
  values.value = JSON.stringify(next, null, 2);
}

const springsSet = (change: Partial<Tuning>) => save({ ...settings, springs: { ...settings.springs, ...change } });
const feelSet = (kind: "hair" | "cloth" | "held", change: Partial<Feel>) => springsSet({ [kind]: { ...settings.springs[kind], ...change } });
const swaySet = (change: Partial<SwayFeel>) => save({ ...settings, sway: { ...settings.sway, ...change } });
const resets: Array<(from: Settings) => void> = [];

function feelKnobs(box: HTMLElement, kind: "hair" | "cloth" | "held"): void {
  const back = slider(box, { label: "Stiffness", min: 0.5, max: 40, step: 0.5, value: settings.springs[kind].back, set: (value) => feelSet(kind, { back: value }) });
  const damping = slider(box, { label: "Damping", min: 0.1, max: 2, step: 0.05, value: settings.springs[kind].damping, set: (value) => feelSet(kind, { damping: value }) });
  resets.push((from) => {
    back(from.springs[kind].back);
    damping(from.springs[kind].damping);
  });
}

function knobs(): void {
  const controls = section(panel, "Play");
  buttons(controls, [
    ["Enter", enter],
    ["Leave", leave],
  ]);
  choice(controls, "From", ["random", ...CORNERS] as const, corner, (value) => (corner = value));
  choice(controls, "Then", ["random", ...GESTURES] as const, gesture, (value) => (gesture = value));
  buttons(
    controls,
    VOICES.map((one) => [one, () => (voice = one)]),
  );
  buttons(
    controls,
    FIDGETS.map((one) => [one, () => (asked = one)]),
  );
  toggle(controls, "Loop: enter, rest through each voice, leave", looping, (on) => (looping = on));
  toggle(controls, "Show her resting frame", framed, (on) => (framed = on));
  const speed = slider(controls, { label: "Speed", min: 0.1, max: 1, step: 0.05, value: settings.speed, set: (value) => save({ ...settings, speed: value }) });
  resets.push((from) => speed(from.speed));

  feelKnobs(section(panel, "Hair", "Stiffness pulls it back to the shape it was made in, in her own falls: a push of more falls than that bends it right over. Damping 1 stops a swing just short of swinging past; less lets it bounce."), "hair");
  feelKnobs(section(panel, "Clothes"), "cloth");
  const heldBox = section(panel, "Held out", "Chains pointing out from her rather than hanging: the ring of light at her waist, bows, the loops of her twin tails.");
  feelKnobs(heldBox, "held");
  const outward = slider(heldBox, {
    label: "Held past, degrees from down",
    min: 30,
    max: 180,
    step: 1,
    value: Math.round((settings.springs.outward * 180) / Math.PI),
    set: (value) => springsSet({ outward: (value * Math.PI) / 180 }),
  });
  resets.push((from) => outward(Math.round((from.springs.outward * 180) / Math.PI)));

  const all = section(panel, "All of them", "Weight 0 keeps the shape they were made in at rest; 1 lets them hang. Felt is how much of her leaps and landings they feel.");
  const weight = slider(all, { label: "Weight", min: 0, max: 1, step: 0.05, value: settings.springs.weight, set: (value) => springsSet({ weight: value }) });
  const felt = slider(all, { label: "Felt", min: 0, max: 2, step: 0.05, value: settings.springs.felt, set: (value) => springsSet({ felt: value }) });
  const collide = toggle(all, "Kept out of her body", settings.springs.collide, (on) => springsSet({ collide: on }));
  resets.push((from) => {
    weight(from.springs.weight);
    felt(from.springs.felt);
    collide(from.springs.collide);
  });

  const upper = section(panel, "Upper body", "How her upper body gives as her hips are pushed, and springs back.");
  const swayKnobs: Array<[keyof SwayFeel, string, number, number, number]> = [
    ["hertz", "Swings back, times a second", 0.5, 4, 0.1],
    ["damping", "Damping", 0.05, 1.5, 0.05],
    ["heavier", "Bows landing", 0, 3, 0.05],
    ["lighter", "Straightens falling", 0, 2, 0.05],
    ["sideways", "Leans from a push", 0, 3, 0.05],
    ["turning", "Lags a turn", 0, 1.5, 0.05],
    ["limit", "Furthest, radians", 0, 0.6, 0.01],
  ];
  for (const [key, label, min, max, step] of swayKnobs) {
    const set = slider(upper, { label, min, max, step, value: settings.sway[key], set: (value) => swaySet({ [key]: value }) });
    resets.push((from) => set(from.sway[key]));
  }

  const faced = section(panel, "Face", "How strongly her face shows what she does: 0 keeps it still, 1 as made.");
  const expression = slider(faced, { label: "Expression", min: 0, max: 1.5, step: 0.05, value: settings.expression, set: (value) => save({ ...settings, expression: value }) });
  resets.push((from) => expression(from.expression));

  const copied = section(panel, "Values", "Copy these and send them over to make them her defaults.");
  copied.append(values);
  buttons(copied, [
    ["Copy", () => void navigator.clipboard.writeText(values.value)],
    [
      "Reset",
      () => {
        save(DEFAULTS);
        for (const reset of resets) reset(DEFAULTS);
      },
    ],
  ]);
}

const values = document.createElement("textarea");
values.className = "values";
values.readOnly = true;
values.value = JSON.stringify(settings, null, 2);

async function start(): Promise<void> {
  knobs();
  const url = new URLSearchParams(window.location.search).get("model");
  if (!url) {
    status.textContent = "Name a model in the address: ?model=<its address>";
    return;
  }
  status.textContent = "loading";
  const mmd = await loadFigureWithin(url, 30_000);
  const rig = rigOf(mmd);
  settle(mmd, () => rig.pose(pose, STILL));
  const span = spanOf(mmd);
  rig.pose(pose, { ...STILL, left: { ...LIMP, raise: 1 } });
  const hand = rig.hand() ?? { x: span.top * 0.11, y: span.top * 1.06 };
  rig.pose(pose, STILL);
  mmd.mesh.rotation.order = "ZYX";
  stage.scene.add(mmd.mesh);
  figure = { mmd, rig, view: viewOf(span), top: span.top, hand };
  retune(mmd, settings.springs);
  requestAnimationFrame(draw);
}

start().catch((failure: unknown) => {
  status.textContent = `Could not load her: ${failure instanceof Error ? failure.message : String(failure)}`;
});
