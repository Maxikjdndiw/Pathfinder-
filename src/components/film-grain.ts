/**
 * FilmGrain: film grain like in the launch video, drawn without an image file.
 * Only on pictures and films (background films, the film overlay, polaroids, the globe photos,
 * the picture in the test result card, the 404 page); paper and plain dark areas stay smooth.
 *
 * A <canvas> at half its parent's size on desktop and at full size on phones (up to 768 px),
 * stretched to 100 % (mix-blend-mode overlay), filled with random grey values about 8 times
 * a second. It only draws while its parent is visible; with reduced motion it draws once.
 */
const FPS = 8;
export const GRAIN_OPACITY = 0.2;
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** CSS pixels per canvas pixel: 2 on desktop, 1 on phones */
const scale = () => (window.matchMedia('(max-width: 768px)').matches ? 1 : 2);

/** every pixel a random grey value 0 to 255, fully opaque */
export function fillNoise(ctx: CanvasRenderingContext2D, image: ImageData): void {
  const px = new Uint32Array(image.data.buffer);
  for (let i = 0; i < px.length; i++) {
    const g = (Math.random() * 256) | 0;
    px[i] = 0xff000000 | (g << 16) | (g << 8) | g;
  }
  ctx.putImageData(image, 0, 0);
}

export function mountFilmGrain(parent: HTMLElement, opacity = GRAIN_OPACITY): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = 'film-grain';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.opacity = String(opacity);
  parent.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  let image: ImageData | null = null;
  const size = () => {
    const k = scale();
    const w = Math.max(1, Math.ceil(parent.clientWidth / k));
    const h = Math.max(1, Math.ceil(parent.clientHeight / k));
    if (canvas.width === w && canvas.height === h && image) return false;
    canvas.width = w;
    canvas.height = h;
    image = ctx.createImageData(w, h);
    return true;
  };
  const draw = () => {
    size();
    if (image) fillNoise(ctx, image);
  };

  if (reduceMotion()) draw();
  else {
    let visible = false;
    let frame = 0;
    let last = 0;
    const loop = (t: number) => {
      frame = 0;
      if (!visible) return;
      if (t - last >= 1000 / FPS) {
        last = t;
        draw();
      }
      frame = requestAnimationFrame(loop);
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    }).observe(parent);
  }
  // a new size: draw again at the new size (also when still)
  new ResizeObserver(() => {
    if (size() && reduceMotion()) draw();
  }).observe(parent);
  return canvas;
}
