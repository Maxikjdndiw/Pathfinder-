/**
 * Result poster for sharing (Instagram story size, 1080 x 1920), drawn on a canvas in the film
 * look of the polaroid result card:
 * - film black with a faint blue glow in the middle (no grain on the background)
 * - logo and "Pathfinder DE" top left
 * - the result card as a polaroid (frame #FBF9F4, 30 px, 150 px at the bottom), tilted in 3D
 *   (rotateX 9°, rotateY -12°, rotateZ -3°) with a deep soft shadow. In the picture: the type's
 *   photo in greyscale with grain, darker towards the bottom, "✦ PATHFINDER RUN" on top, then
 *   "DEIN TYP", the type's name in Newsreader, its line and the matching fields. In the bottom
 *   frame in Newsreader italic: "Mein Typ, <month> <year>".
 * - "Und welcher Typ bist du?" bottom left, "MYPATHFINDER.SITE" bottom right
 * Drawn only after the fonts are ready.
 */
import '@fontsource/newsreader/400.css';
import '@fontsource/newsreader/400-italic.css';

export interface PosterData {
  name: string;
  line: string;
  photo: string;
  fields: string[];
}

const W = 1080;
const H = 1920;
const FILM = '#0B0B0C';
const PAPER = '#F4F1EA';
const FRAME = '#FBF9F4';
const INK = '#1D1D1F';
const SERIF = 'Newsreader, Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';
const DISPLAY = '"Bricolage Grotesque Variable", "Bricolage Grotesque", Inter, system-ui, sans-serif';

// the polaroid, flat: 760 x 1090, picture 700 x 910
const CW = 760;
const CH = 1090;
const BORDER = 30;
const BOTTOM = 150;
const IW = CW - 2 * BORDER;
const IH = CH - BORDER - BOTTOM;

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

const loadImg = (src: string) =>
  new Promise<HTMLImageElement | null>((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function spaced(ctx: CanvasRenderingContext2D, px: number) {
  if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > max && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

/** the photo, covering the picture area, in greyscale with a little more contrast (like the films) */
function photoLayer(photo: HTMLImageElement | null, grain: HTMLImageElement | null): HTMLCanvasElement {
  const [c, ctx] = canvas(IW, IH);
  ctx.fillStyle = '#222224';
  ctx.fillRect(0, 0, IW, IH);
  if (photo) {
    const s = Math.max(IW / photo.naturalWidth, IH / photo.naturalHeight);
    const w = photo.naturalWidth * s;
    const h = photo.naturalHeight * s;
    ctx.drawImage(photo, (IW - w) / 2, (IH - h) / 2, w, h);
    try {
      // grayscale(1) contrast(1.2), done by hand (canvas filters are not everywhere)
      const img = ctx.getImageData(0, 0, IW, IH);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        const v = Math.max(0, Math.min(255, (y - 128) * 1.2 + 128));
        d[i] = d[i + 1] = d[i + 2] = v;
      }
      ctx.putImageData(img, 0, 0);
    } catch {
      /* not readable: the photo stays as it is */
    }
  }
  // the same fine film grain as on the site (public/film/grain.svg, 220 px tiles, overlay, 0.5
  // like the picture on the test result card), at a random offset
  const pattern = grain ? ctx.createPattern(grain, 'repeat') : null;
  if (pattern) {
    const ox = Math.round(Math.random() * 220);
    const oy = Math.round(Math.random() * 220);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.5;
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pattern;
    ctx.fillRect(ox, oy, IW, IH);
    ctx.restore();
  }
  return c;
}

/** the polaroid, flat, as an image */
function polaroid(d: PosterData, photo: HTMLImageElement | null, grain: HTMLImageElement | null): HTMLCanvasElement {
  const [c, ctx] = canvas(CW, CH);
  ctx.fillStyle = FRAME;
  ctx.fillRect(0, 0, CW, CH);
  ctx.save();
  ctx.translate(BORDER, BORDER);
  ctx.drawImage(photoLayer(photo, grain), 0, 0);

  // dark at the top for the label, much darker towards the bottom for the text
  const top = ctx.createLinearGradient(0, 0, 0, IH * 0.25);
  top.addColorStop(0, 'rgba(11,11,12,0.55)');
  top.addColorStop(1, 'rgba(11,11,12,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, IW, IH * 0.25);
  const bottom = ctx.createLinearGradient(0, IH * 0.35, 0, IH);
  bottom.addColorStop(0, 'rgba(11,11,12,0)');
  bottom.addColorStop(0.5, 'rgba(11,11,12,0.72)');
  bottom.addColorStop(1, 'rgba(11,11,12,0.95)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, IH * 0.35, IW, IH * 0.65);

  const pad = 44;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPER;

  // top: ✦ PATHFINDER RUN
  ctx.font = `500 22px ${SANS}`;
  spaced(ctx, 5.5);
  ctx.fillText('✦ PATHFINDER RUN', pad, 64);

  // bottom: fields, line, name, "DEIN TYP", from the bottom up
  let y = IH - pad;
  if (d.fields.length) {
    ctx.font = `500 18px ${SANS}`;
    spaced(ctx, 4.5);
    ctx.fillStyle = 'rgba(244,241,234,0.62)';
    // break only between fields, never inside one
    const fields: string[] = [];
    for (const f of d.fields.map((x) => x.toUpperCase())) {
      const last = fields[fields.length - 1];
      if (last && ctx.measureText(`${last} · ${f}`).width <= IW - 2 * pad) fields[fields.length - 1] = `${last} · ${f}`;
      else fields.push(f);
    }
    fields.splice(2);
    for (const l of fields.reverse()) {
      ctx.fillText(l, pad, y);
      y -= 30;
    }
    y -= 22;
  }
  ctx.font = `400 28px ${SANS}`;
  spaced(ctx, 0);
  ctx.fillStyle = 'rgba(244,241,234,0.88)';
  const lines = wrap(ctx, d.line, IW - 2 * pad).slice(0, 3);
  for (const l of lines.reverse()) {
    ctx.fillText(l, pad, y);
    y -= 40;
  }
  y -= 18;
  // the name, as large as fits
  let size = 120;
  ctx.font = `400 ${size}px ${SERIF}`;
  spaced(ctx, -2);
  while (ctx.measureText(d.name).width > IW - 2 * pad && size > 56) {
    size -= 4;
    ctx.font = `400 ${size}px ${SERIF}`;
  }
  ctx.fillStyle = PAPER;
  ctx.fillText(d.name, pad - 4, y);
  y -= size * 0.92 + 14;
  ctx.font = `500 20px ${SANS}`;
  spaced(ctx, 5);
  ctx.fillStyle = 'rgba(244,241,234,0.8)';
  ctx.fillText('DEIN TYP', pad, y);
  ctx.restore();

  // the bottom frame: "Mein Typ, November 2026"
  const now = new Date();
  ctx.fillStyle = INK;
  ctx.font = `italic 400 46px ${SERIF}`;
  spaced(ctx, 0);
  ctx.fillText(`Mein Typ, ${MONTHS[now.getMonth()]} ${now.getFullYear()}`, BORDER + 8, CH - BOTTOM / 2 + 16);
  return c;
}

/* ---------- 3D: the flat polaroid onto the poster, in perspective ---------- */
type P = [number, number];
const RAD = Math.PI / 180;

/** CSS order: rotateX(9deg) rotateY(-12deg) rotateZ(-3deg) applies Z first, then Y, then X */
function project(x: number, y: number, cx: number, cy: number): P {
  const rz = -3 * RAD;
  const ry = -12 * RAD;
  const rx = 9 * RAD;
  let X = x * Math.cos(rz) - y * Math.sin(rz);
  let Y = x * Math.sin(rz) + y * Math.cos(rz);
  let Z = 0;
  // rotateY
  const x2 = X * Math.cos(ry) + Z * Math.sin(ry);
  Z = -X * Math.sin(ry) + Z * Math.cos(ry);
  X = x2;
  // rotateX
  const y2 = Y * Math.cos(rx) - Z * Math.sin(rx);
  Z = Y * Math.sin(rx) + Z * Math.cos(rx);
  Y = y2;
  const d = 2400; // perspective
  const s = d / (d - Z);
  return [cx + X * s, cy + Y * s];
}

/** draws the source triangle s of img onto the destination triangle t (affine), slightly enlarged against seams */
function triangle(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, s: P[], t: P[]) {
  const [[x0, y0], [x1, y1], [x2, y2]] = t;
  const [[u0, v0], [u1, v1], [u2, v2]] = s;
  const mx = (x0 + x1 + x2) / 3;
  const my = (y0 + y1 + y2) / 3;
  const grow = (x: number, y: number): P => {
    const dx = x - mx;
    const dy = y - my;
    const l = Math.hypot(dx, dy) || 1;
    return [x + (dx / l) * 1.6, y + (dy / l) * 1.6];
  };
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...grow(x0, y0));
  ctx.lineTo(...grow(x1, y1));
  ctx.lineTo(...grow(x2, y2));
  ctx.closePath();
  ctx.clip();
  const den = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
  if (Math.abs(den) < 1e-9) {
    ctx.restore();
    return;
  }
  const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / den;
  const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / den;
  const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / den;
  const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / den;
  const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / den;
  const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / den;
  ctx.setTransform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function drawTilted(ctx: CanvasRenderingContext2D, card: HTMLCanvasElement, cx: number, cy: number) {
  const NX = 20;
  const NY = 28;
  const at = (i: number, j: number) => project((i / NX - 0.5) * CW, (j / NY - 0.5) * CH, cx, cy);
  const src = (i: number, j: number): P => [(i / NX) * CW, (j / NY) * CH];

  // deep soft shadow under the card: its outline, blurred, a little lower
  const outline = [at(0, 0), at(NX, 0), at(NX, NY), at(0, NY)];
  ctx.save();
  ctx.fillStyle = FILM;
  for (const [blur, off, alpha] of [
    [120, 90, 0.7],
    [40, 30, 0.5],
  ] as const) {
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetY = off;
    ctx.beginPath();
    outline.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  for (let j = 0; j < NY; j++) {
    for (let i = 0; i < NX; i++) {
      const p00 = at(i, j);
      const p10 = at(i + 1, j);
      const p01 = at(i, j + 1);
      const p11 = at(i + 1, j + 1);
      triangle(ctx, card, [src(i, j), src(i + 1, j), src(i, j + 1)], [p00, p10, p01]);
      triangle(ctx, card, [src(i + 1, j), src(i + 1, j + 1), src(i, j + 1)], [p10, p11, p01]);
    }
  }
}

/** the whole poster as a PNG */
export async function renderPoster(d: PosterData): Promise<Blob> {
  await Promise.race([
    Promise.all([
      document.fonts.load(`400 120px ${SERIF}`),
      document.fonts.load(`italic 400 46px ${SERIF}`),
      document.fonts.load(`400 28px ${SANS}`),
      document.fonts.load(`500 22px ${SANS}`),
      document.fonts.load(`700 40px ${DISPLAY}`),
    ]),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
  await document.fonts.ready;
  const [photo, mark, grain] = await Promise.all([loadImg(d.photo), loadImg('/pathfinder-mark-dark.svg'), loadImg('/film/grain.svg')]);

  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = FILM;
  ctx.fillRect(0, 0, W, H);
  // a faint blue glow in the middle
  const glow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 760);
  glow.addColorStop(0, 'rgba(46,139,255,0.2)');
  glow.addColorStop(1, 'rgba(46,139,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // top left: logo and name
  if (mark) ctx.drawImage(mark, 80, 96, 52, 52);
  ctx.fillStyle = PAPER;
  ctx.textBaseline = 'middle';
  ctx.font = `700 40px ${DISPLAY}`;
  spaced(ctx, -0.8);
  ctx.fillText('Pathfinder DE', 80 + (mark ? 68 : 0), 123);
  ctx.textBaseline = 'alphabetic';

  // the polaroid
  drawTilted(ctx, polaroid(d, photo, grain), W / 2, 960);

  // bottom: the question left, the address right
  ctx.fillStyle = PAPER;
  ctx.font = `400 50px ${SERIF}`;
  spaced(ctx, -0.5);
  ctx.fillText('Und welcher Typ bist du?', 80, 1812);
  ctx.font = `500 22px ${SANS}`;
  spaced(ctx, 5.5);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244,241,234,0.72)';
  ctx.fillText('MYPATHFINDER.SITE', W - 80 + 5.5, 1806);
  ctx.textAlign = 'left';

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no image'))), 'image/png'));
}
