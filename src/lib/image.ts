// Server-side garden images for READMEs: PNG (exact pixels) and animated SVG (PNG + SMIL overlay).
import { applyPalette, GIFEncoder, quantize } from "gifenc";
import { themeById } from "./biomes";
import { buildLayout, H, iso, W, type Layout } from "./garden";
import { encodePNG } from "./png";
import { PixelBuffer } from "./render/pixel";
import { renderScene } from "./render/scene";
import type { GardenRecord } from "./store";

type ImageOpts = { theme?: string | null; night?: boolean; scale?: number };
const clampScale = (s?: number) => Math.max(1, Math.min(4, Math.round(s ?? 2) || 2));

function frame(rec: GardenRecord, layout: Layout, t: number, opts: ImageOpts) {
  const p = rec.progression;
  const b = new PixelBuffer(W, H);
  renderScene(b, layout, p, { t, theme: themeById(opts.theme), night: opts.night ? 1 : 0, motion: true, ambient: p.ambient });
  return crop(b, layout);
}

export function gardenPNG(rec: GardenRecord, opts: ImageOpts) {
  return encodePNG(frame(rec, buildLayout(rec.progression, rec.username), 2.2, opts), clampScale(opts.scale));
}

/** Looping animated GIF: the live garden (wind, water, fish, butterflies, lanterns) at 10 fps. */
export function gardenGIF(rec: GardenRecord, opts: ImageOpts & { frames?: number }) {
  const layout = buildLayout(rec.progression, rec.username);
  const n = Math.max(6, Math.min(48, opts.frames ?? 30));
  const k = clampScale(opts.scale);
  const frames = Array.from({ length: n }, (_, i) => upscale(frame(rec, layout, 2 + i * 0.1, opts), k));
  // One shared palette (sampled from a few frames) keeps colours stable between frames.
  const sample = new Uint8Array(frames[0].data.length * 3);
  [0, Math.floor(n / 3), Math.floor((2 * n) / 3)].forEach((f, j) => sample.set(frames[f].data, j * frames[0].data.length));
  const palette = quantize(sample, 256);
  const gif = GIFEncoder();
  for (const f of frames) gif.writeFrame(applyPalette(f.data, palette), f.w, f.h, { palette, delay: 100 });
  gif.finish();
  return Buffer.from(gif.bytes());
}

function upscale(b: PixelBuffer, k: number) {
  if (k === 1) return { w: b.w, h: b.h, data: new Uint8Array(b.data.buffer.slice(0)) };
  const w = b.w * k, h = b.h * k, out = new Uint8Array(w * h * 4);
  const src = new Uint32Array(b.data.buffer), dst = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / k) * b.w;
    for (let x = 0; x < w; x++) dst[y * w + x] = src[row + Math.floor(x / k)];
  }
  return { w, h, data: out };
}

/** Frame the island at a fixed 16:10 aspect so small gardens aren't lost in the sky. */
export const CROP_W = 192, CROP_H = 120;
function crop(b: PixelBuffer, layout: Layout) {
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (const t of layout.land) {
    const p = iso(t.gx, t.gy);
    x0 = Math.min(x0, p.x - 8); x1 = Math.max(x1, p.x + 8); y0 = Math.min(y0, p.y - 36); y1 = Math.max(y1, p.y + 22);
  }
  const k = Math.max(1, (x1 - x0 + 24) / CROP_W, (y1 - y0 + 16) / CROP_H); // >1 only for very large islands
  const w = Math.min(W, Math.round(CROP_W * k)), h = Math.min(H, Math.round(CROP_H * k));
  const sx = Math.max(0, Math.min(W - w, Math.round((x0 + x1) / 2 - w / 2)));
  const sy = Math.max(0, Math.min(H - h, Math.round((y0 + y1) / 2 - h / 2)));
  const out = new PixelBuffer(w, h);
  for (let y = 0; y < h; y++) out.data.set(b.data.subarray(((sy + y) * W + sx) * 4, ((sy + y) * W + sx + w) * 4), y * w * 4);
  return out;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function gardenSVG(rec: GardenRecord, opts: { theme?: string | null; night?: boolean }) {
  const buf = gardenPNG(rec, { ...opts, scale: 2 });
  const png = buf.toString("base64");
  const p = rec.progression;
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const glow = themeById(opts.theme).glow.toString(16).padStart(6, "0");
  // Fireflies / sparkles animate in GitHub READMEs (SMIL works inside <img>-rendered SVG).
  const sparkles = Array.from({ length: 10 }, (_, i) => {
    const x = w * 0.15 + ((i * 97) % (w * 0.7)), y = h * 0.25 + ((i * 53) % (h * 0.6)), d = 2 + (i % 4);
    return `<rect x="${x}" y="${y}" width="4" height="4" fill="#${glow}"><animate attributeName="opacity" values="0;1;0" dur="${d}s" begin="${(i * 0.37).toFixed(2)}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;${(i % 3) * 4 - 4} -10;0 0" dur="${d + 1}s" repeatCount="indefinite"/></rect>`;
  }).join("");
  const name = esc(rec.activity.login);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + 44}" viewBox="0 0 ${w} ${h + 44}" role="img" aria-label="${name}'s DevGarden: Stage ${p.stage} ${esc(p.stageName)}, level ${p.level}">
<title>${name}'s DevGarden — Stage ${p.stage}: ${esc(p.stageName)}</title>
<rect width="100%" height="100%" rx="12" fill="#0b1f1a"/>
<image href="data:image/png;base64,${png}" width="${w}" height="${h}" style="image-rendering:pixelated"/>
${sparkles}
<g font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="14" fill="#e8fff2">
<text x="16" y="${h + 28}" font-weight="700">🌱 ${name}</text>
<text x="${w / 2}" y="${h + 28}" text-anchor="middle" fill="#7dffb0">Stage ${p.stage} · ${esc(p.stageName)} · Lv ${p.level}</text>
<text x="${w - 16}" y="${h + 28}" text-anchor="end" fill="#9ab8ad">DevGarden</text>
</g></svg>`;
}
