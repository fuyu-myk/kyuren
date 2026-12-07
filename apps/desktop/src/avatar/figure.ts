import { MMDLoader, type MMD } from "@moeru/three-mmd";
import { MMDSpringBonePlugin } from "@moeru/three-mmd-physics-springbone";
import { ImageLoader, Loader, LoadingManager, Texture, Vector3, type Material } from "three";
import type { Span } from "@/avatar/view";

/// A model's own textures are often many and 2048 square, which would hold half a gigabyte of
/// graphics memory for a figure a few hundred points tall.
const LARGEST = 1024;

function small(image: HTMLImageElement): HTMLImageElement | HTMLCanvasElement {
  const side = Math.max(image.width, image.height);
  if (side <= LARGEST) return image;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((image.width * LARGEST) / side);
  canvas.height = Math.round((image.height * LARGEST) / side);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/// Shrinks each texture as it arrives, before it is first drawn. The model is ready before its
/// textures are, so they cannot be shrunk once it has loaded.
class SmallTextures extends Loader<Texture> {
  override load(url: string, onLoad?: (texture: Texture) => void, onProgress?: (event: ProgressEvent) => void, onError?: (failure: unknown) => void): Texture {
    const texture = new Texture();
    const images = new ImageLoader(this.manager).setCrossOrigin(this.crossOrigin).setPath(this.path);
    images.load(
      url,
      (image) => {
        texture.image = small(image);
        texture.needsUpdate = true;
        onLoad?.(texture);
      },
      onProgress,
      onError,
    );
    return texture;
  }
}

function texturesOf(material: Material): Texture[] {
  return Object.values(material).filter((value): value is Texture => (value as Texture | null)?.isTexture === true);
}

function materialsOf(mmd: MMD): Material[] {
  return Array.isArray(mmd.mesh.material) ? mmd.mesh.material : [mmd.mesh.material];
}

/// The model as the user gave it, its hair and clothes moved by springs worked out from the
/// physics it was made with.
export async function loadFigure(url: string): Promise<MMD> {
  const manager = new LoadingManager();
  manager.addHandler(/\.(png|jpe?g|bmp|gif|webp)$/i, new SmallTextures(manager));
  return new MMDLoader(manager).register(MMDSpringBonePlugin).loadAsync(url);
}

/// A load that never ends would leave nothing standing for Kyuren, so one that takes too long is a
/// failure, and the model is let go if it arrives after all.
export function loadFigureWithin(url: string, ms: number): Promise<MMD> {
  return new Promise((resolve, reject) => {
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      reject(new Error(`the model took longer than ${Math.round(ms / 1000)} seconds to load`));
    }, ms);
    loadFigure(url).then(
      (mmd) => {
        clearTimeout(timer);
        if (late) disposeFigure(mmd);
        else resolve(mmd);
      },
      (failure: unknown) => {
        clearTimeout(timer);
        reject(failure);
      },
    );
  });
}

/// A second of her standing as she first will, so hair and clothes have fallen into place around
/// her before she is seen rather than swinging down as she appears.
export function settle(mmd: MMD, posed: () => void): void {
  for (let step = 0; step < 60; step++) {
    mmd.beforeUpdate();
    posed();
    mmd.update(1 / 60);
  }
}

/// Measured as she stands posed, hair fallen, rather than from the model as made: a model is often
/// made with its arms held out, and its hair where no gravity has yet moved it.
export function spanOf(mmd: MMD): Span {
  const { mesh } = mmd;
  mesh.updateMatrixWorld(true);
  mesh.skeleton.update();
  const at = new Vector3();
  const span: Span = { left: 0, right: 0, top: 0 };
  const count = mesh.geometry.getAttribute("position")?.count ?? 0;
  for (let vertex = 0; vertex < count; vertex++) {
    mesh.getVertexPosition(vertex, at);
    span.left = Math.min(span.left, at.x);
    span.right = Math.max(span.right, at.x);
    span.top = Math.max(span.top, at.y);
  }
  return span;
}

export function disposeFigure(mmd: MMD): void {
  mmd.mesh.removeFromParent();
  for (const material of materialsOf(mmd)) {
    for (const texture of texturesOf(material)) texture.dispose();
    material.dispose();
  }
  mmd.mesh.geometry.dispose();
  mmd.dispose();
}
