import type * as Phaser from 'phaser';

export type Point = { x: number; y: number };

/**
 * The canvas is as fine as the display, up to three dots per CSS pixel. All scenes and the
 * buttons above them count in CSS pixels, so only this file knows about the difference.
 */
let dots = 1;

const parent = (): HTMLElement => document.getElementById('game')!;
export const screenSize = (): { w: number; h: number } => ({ w: parent().clientWidth, h: parent().clientHeight });

/** What Phaser needs to start with. */
export function measure(): { width: number; height: number; zoom: number } {
  dots = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  const { w, h } = screenSize();
  return { width: Math.round(w * dots), height: Math.round(h * dots), zoom: 1 / dots };
}

/** Follows the window: turned phones, toolbars that hide, another monitor. */
export function follow(game: Phaser.Game): void {
  let last = '';
  const check = (): void => {
    const { width, height, zoom } = measure(), key = `${width}x${height}x${zoom}`;
    if (!width || !height || key === last || !game.isBooted) return;
    last = key;
    game.scale.setZoom(zoom);
    game.scale.resize(width, height);
  };
  new ResizeObserver(check).observe(parent());
  window.addEventListener('resize', check);
}

/** Rounds a zoom so that every pixel of the art covers whole dots of the display. */
export const crisp = (zoom: number, how: (n: number) => number = Math.floor): number => Math.max(1, how(zoom * dots + (how === Math.floor ? 1e-6 : how === Math.ceil ? -1e-6 : 0))) / dots;

export const zoomOf = (cam: Phaser.Cameras.Scene2D.Camera): number => cam.zoom / dots;
export const setZoom = (cam: Phaser.Cameras.Scene2D.Camera, zoom: number): void => { cam.setZoom(zoom * dots); };

/** Where a pointer is, in CSS pixels. */
export const spot = (p: Phaser.Input.Pointer): Point => ({ x: p.x / dots, y: p.y / dots });

export function toWorld(cam: Phaser.Cameras.Scene2D.Camera, x: number, y: number): Point {
  const v = cam.worldView, z = zoomOf(cam);
  return { x: v.x + x / z, y: v.y + y / z };
}

export function toScreen(cam: Phaser.Cameras.Scene2D.Camera, x: number, y: number): Point {
  const v = cam.worldView, z = zoomOf(cam);
  return { x: (x - v.x) * z, y: (y - v.y) * z };
}

/** Shows a part of the world as big as it fits between the bars at the top and the bottom. */
export function frame(cam: Phaser.Cameras.Scene2D.Camera, box: { x: number; y: number; w: number; h: number }, space: { top: number; bottom: number }, max = 14): void {
  const { w, h } = screenSize();
  setZoom(cam, crisp(Math.min(max, Math.max(1, Math.min(w / box.w, (h - space.top - space.bottom) / box.h)))));
  cam.centerOn(box.x + box.w / 2, box.y + box.h / 2 + (space.bottom - space.top) / 2 / zoomOf(cam));
}

/** A lifted finger keeps showing what it touched for a moment, then points at nothing. A mouse stays where it is. */
export function letGo(scene: Phaser.Scene, p: Phaser.Input.Pointer, was: Point | undefined, now: () => Point | undefined, clear: () => void): void {
  if (p.wasTouch) scene.time.delayedCall(1_800, () => { if (now() === was) clear(); });
}
