import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import type { Rect } from "@/avatar/rest";
import { frustumOf } from "@/avatar/view";

/// The frame is the part of the screen the canvas covers now.
export type Stage = { renderer: WebGLRenderer; scene: Scene; camera: OrthographicCamera; frame: Rect | null };

/// Toon shading reads light from one direction: too little of it and the whole figure falls into
/// its shadow tone and looks grey.
const AMBIENT = 1;
const SUN = 3;

export function makeStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, AMBIENT));
  const sun = new DirectionalLight(0xffffff, SUN);
  sun.position.set(-1, 1, 1).normalize();
  scene.add(sun);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  return { renderer, scene, camera, frame: null };
}

/// The canvas cut to a frame on the screen, its camera showing that part of her world, resized only
/// when the frame changes.
export function showFrame(stage: Stage, canvas: HTMLCanvasElement, rect: Rect, scale: number): void {
  const was = stage.frame;
  if (!was || was.width !== rect.width || was.height !== rect.height) stage.renderer.setSize(rect.width, rect.height);
  if (!was || was.x !== rect.x || was.y !== rect.y) canvas.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
  stage.frame = rect;
  Object.assign(stage.camera, frustumOf(rect, scale));
  stage.camera.position.set(0, 0, 100);
  stage.camera.lookAt(0, 0, 0);
  stage.camera.updateProjectionMatrix();
}
