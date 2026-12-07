import { AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import type { Rect } from "@/avatar/rest";

export type Stage = { renderer: WebGLRenderer; scene: Scene; camera: OrthographicCamera };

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
  return { renderer, scene, camera };
}

/// Sizes the canvas to where she stands and frames her in it, feet on its bottom edge, the top of
/// her head just inside its top.
export function frameFigure(stage: Stage, canvas: HTMLCanvasElement, rect: Rect, tall: number): void {
  stage.renderer.setSize(rect.width, rect.height);
  canvas.style.transform = `translate(${rect.x}px, ${rect.y}px)`;
  const height = tall * 1.04;
  const width = height * (rect.width / rect.height);
  const bottom = -height * 0.01;
  Object.assign(stage.camera, { left: -width / 2, right: width / 2, top: bottom + height, bottom });
  stage.camera.position.set(0, 0, 100);
  stage.camera.lookAt(0, 0, 0);
  stage.camera.updateProjectionMatrix();
}
