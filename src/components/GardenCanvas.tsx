"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { mix, type Theme } from "@/lib/biomes";
import { buildLayout, H, iso, W } from "@/lib/garden";
import type { GardenObject, Progression } from "@/lib/progression";
import { PixelBuffer } from "@/lib/render/pixel";
import { renderScene, revealDuration } from "@/lib/render/scene";

export interface CameraApi {
  zoom(factor: number): void;
  reset(): void;
  focus(id: string): void;
}

interface Props {
  progression: Progression;
  seed: string;
  theme: Theme;
  night?: number;
  interactive?: boolean;
  /** Play the growth reveal whenever this key changes. */
  revealKey?: string | number;
  /** Render one frame only (cheap thumbnails). */
  still?: boolean;
  selectedId?: string | null;
  onSelect?: (o: GardenObject | null) => void;
  api?: React.RefObject<CameraApi | null>;
  label?: string;
  fps?: number;
  className?: string;
  /** Where the island sits horizontally (0..1) and how much of the view it fills. */
  focusX?: number;
  fill?: number;
  /** Show name tags over repo trees and landmarks. */
  labels?: boolean;
}

const useReducedMotion = () => {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
};

/** Kinds that get a name tag, and how high above the ground (buffer px) by stage. */
const LABELLED: Partial<Record<GardenObject["kind"], (stage: number) => number>> = {
  heartTree: (s) => [8, 14, 22, 34, 38, 42][s - 1],
  repoTree: (s) => [6, 12, 18, 28, 32, 36][s - 1],
  pond: () => 2,
  fountain: () => 16,
  gazebo: (s) => (s >= 6 ? 30 : 24),
  shrine: () => 20,
  board: () => 18,
  bridge: () => 8,
};
const TAG_ICON: Partial<Record<GardenObject["kind"], string>> = {
  heartTree: "💚", repoTree: "", pond: "💧", fountain: "⛲", gazebo: "🚀", shrine: "⛩️", board: "🤝", bridge: "🌉",
};

export default function GardenCanvas({
  progression, seed, theme, night = 0, interactive = false, revealKey, still = false, selectedId, onSelect, api, label, fps = 30, className, focusX = 0.5, fill = 0.8, labels = false,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const layout = useMemo(() => buildLayout(progression, seed), [progression, seed]);
  const [hover, setHover] = useState<{ x: number; y: number; text: string } | null>(null);
  const tagged = useMemo(
    () => (labels ? layout.placements.filter((p) => LABELLED[p.obj.kind] !== undefined) : []),
    [labels, layout],
  );
  const tagEls = useRef<(HTMLButtonElement | null)[]>([]);

  // Mutable render state lives in a ref so the rAF loop never re-subscribes.
  const st = useRef({
    cam: { x: 0, y: 0, s: 1 }, target: { x: 0, y: 0, s: 1 }, fit: 1,
    revealStart: -1, effects: [] as { index: number; start: number }[], selected: 0, night, theme, visible: true, dirty: true,
  });
  st.current.night = night;
  st.current.theme = theme;
  st.current.selected = layout.placements.find((p) => p.obj.id === selectedId)?.index ?? 0;
  st.current.dirty = true;

  // Land bounds → camera fit.
  const bounds = useMemo(() => {
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (const t of layout.land) {
      const p = iso(t.gx, t.gy);
      x0 = Math.min(x0, p.x - 8); x1 = Math.max(x1, p.x + 8); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y + 20);
    }
    return { x0, x1, y0: y0 - 34, y1 };
  }, [layout]);

  const fitCamera = (snap = false) => {
    const el = wrap.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    const cover = Math.max(cw / W, ch / H);
    const bw = bounds.x1 - bounds.x0, bh = bounds.y1 - bounds.y0;
    // Interactive view leaves room for the top bar and stats bar, so the whole island is visible.
    const usableH = interactive ? ch - 190 : ch;
    const s = Math.min(cover * 3.5, Math.max(interactive ? cover * 0.5 : cover, Math.min((cw * fill) / bw, (usableH * fill) / bh)));
    const cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.y0 + bounds.y1) / 2;
    const t = { s, x: cw * focusX - cx * s, y: (interactive ? 80 + usableH / 2 : ch / 2) - cy * s };
    const S = st.current;
    S.fit = s;
    S.target = clamp(t, cw, ch);
    if (snap) S.cam = { ...S.target };
    S.dirty = true;
  };

  const clamp = (c: { x: number; y: number; s: number }, cw: number, ch: number) => {
    const cover = Math.max(cw / W, ch / H);
    if (!interactive) {
      const s = Math.max(cover, Math.min(c.s, st.current.fit * 4));
      return { s, x: Math.min(0, Math.max(cw - W * s, c.x)), y: Math.min(0, Math.max(ch - H * s, c.y)) };
    }
    // Explorer: move freely; just keep the island's centre somewhere on screen.
    const s = Math.max(cover * 0.5, Math.min(c.s, st.current.fit * 6));
    const icx = (bounds.x0 + bounds.x1) / 2, icy = (bounds.y0 + bounds.y1) / 2;
    const x = Math.min(cw * 0.95 - icx * s, Math.max(cw * 0.05 - icx * s, c.x));
    const y = Math.min(ch * 0.95 - icy * s, Math.max(ch * 0.05 - icy * s, c.y));
    return { s, x, y };
  };

  useEffect(() => {
    fitCamera(true);
    const ro = new ResizeObserver(() => fitCamera(true));
    if (wrap.current) ro.observe(wrap.current);
    const io = new IntersectionObserver(([e]) => (st.current.visible = e.isIntersecting));
    if (wrap.current) io.observe(wrap.current);
    return () => { ro.disconnect(); io.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds, focusX, fill]);

  useEffect(() => {
    if (revealKey !== undefined && !reduced && !still) st.current.revealStart = performance.now() / 1000;
  }, [revealKey, reduced, still, layout]);

  useEffect(() => {
    if (!api) return;
    api.current = {
      zoom: (f) => {
        const el = wrap.current!;
        const S = st.current, cw = el.clientWidth, ch = el.clientHeight;
        const s = S.target.s * f;
        const cx = (cw / 2 - S.target.x) / S.target.s, cy = (ch / 2 - S.target.y) / S.target.s;
        S.target = clamp({ s, x: cw / 2 - cx * s, y: ch / 2 - cy * s }, cw, ch);
      },
      reset: () => fitCamera(),
      focus: (id) => {
        const pl = layout.placements.find((p) => p.obj.id === id);
        const el = wrap.current;
        if (!pl || !el || pl.gx < 0) return;
        const S = st.current, cw = el.clientWidth, ch = el.clientHeight;
        const s = Math.max(S.target.s, S.fit * 1.8);
        S.target = clamp({ s, x: cw / 2 - pl.x * s, y: ch / 2 - (pl.y - 10) * s }, cw, ch);
      },
    };
  });

  // Render loop.
  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const buf = new PixelBuffer(W, H);
    const img = ctx.createImageData(W, H);
    let raf = 0, last = 0;
    const motion = !reduced && !still;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const S = st.current;
      // Camera easing.
      const c = S.cam, g = S.target;
      const k = motion ? 0.18 : 1;
      c.x += (g.x - c.x) * k; c.y += (g.y - c.y) * k; c.s += (g.s - c.s) * k;
      cv.style.transform = `translate3d(${c.x}px, ${c.y}px, 0) scale(${c.s})`;
      tagged.forEach((pl, i) => {
        const el = tagEls.current[i];
        if (el) el.style.transform = `translate3d(${c.x + pl.x * c.s}px, ${c.y + (pl.y - LABELLED[pl.obj.kind]!(pl.obj.stage)) * c.s}px, 0) translate(-50%, -100%)`;
      });

      const sec = now / 1000;
      if (!S.visible || (!motion && !S.dirty) || now - last < 1000 / fps) return;
      last = now;
      S.dirty = false;
      const reveal = S.revealStart > 0 ? sec - S.revealStart : undefined;
      if (reveal !== undefined && reveal > revealDuration(layout)) S.revealStart = -1;
      S.effects = S.effects.filter((e) => sec - e.start < 1);
      renderScene(buf, layout, progression, {
        t: motion ? sec : 2.2, theme: S.theme, night: S.night, motion, ambient: progression.ambient,
        reveal: S.revealStart > 0 ? reveal : undefined, effects: S.effects, selected: S.selected,
      });
      img.data.set(buf.data);
      ctx.putImageData(img, 0, 0);
      (cv as unknown as { ids: Uint16Array }).ids = buf.ids;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [layout, progression, reduced, still, fps, tagged]);

  // Interaction: pan / zoom / pick.
  const drag = useRef<{ x: number; y: number; moved: number; pointers: Map<number, { x: number; y: number }>; pinch?: number }>({ x: 0, y: 0, moved: 0, pointers: new Map() });

  const pick = (clientX: number, clientY: number) => {
    const cv = canvas.current!;
    const r = cv.getBoundingClientRect();
    const bx = Math.floor(((clientX - r.left) / r.width) * W), by = Math.floor(((clientY - r.top) / r.height) * H);
    const ids = (cv as unknown as { ids?: Uint16Array }).ids;
    if (!ids) return null;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const x = bx + dx, y = by + dy;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const id = ids[y * W + x];
      if (id) return layout.placements[id - 1];
    }
    return null;
  };

  const handlers = interactive
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          const d = drag.current;
          d.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          d.x = e.clientX; d.y = e.clientY; d.moved = 0; d.pinch = undefined;
        },
        onPointerMove: (e: React.PointerEvent) => {
          const d = drag.current;
          const el = wrap.current!;
          if (!d.pointers.has(e.pointerId)) {
            const pl = pick(e.clientX, e.clientY);
            const r = el.getBoundingClientRect();
            setHover(pl ? { x: e.clientX - r.left, y: e.clientY - r.top, text: `${pl.obj.label} · ${pl.obj.stageName}` } : null);
            el.style.cursor = pl ? "pointer" : "grab";
            return;
          }
          d.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const S = st.current;
          if (d.pointers.size === 2) {
            const [a, b] = [...d.pointers.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (d.pinch) {
              const r = el.getBoundingClientRect();
              zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, dist / d.pinch);
            }
            d.pinch = dist;
            d.moved += 10;
            return;
          }
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          d.moved += Math.abs(dx) + Math.abs(dy);
          d.x = e.clientX; d.y = e.clientY;
          S.target = clamp({ ...S.target, x: S.target.x + dx, y: S.target.y + dy }, el.clientWidth, el.clientHeight);
          S.cam = { ...S.cam, x: S.cam.x + dx, y: S.cam.y + dy };
          setHover(null);
        },
        onPointerUp: (e: React.PointerEvent) => {
          const d = drag.current;
          d.pointers.delete(e.pointerId);
          if (d.moved < 6 && d.pointers.size === 0) {
            const pl = pick(e.clientX, e.clientY);
            if (pl) st.current.effects.push({ index: pl.index, start: performance.now() / 1000 });
            onSelect?.(pl?.obj ?? null);
          }
        },
        onPointerLeave: () => setHover(null),
        onWheel: (e: React.WheelEvent) => {
          const r = wrap.current!.getBoundingClientRect();
          zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0015));
        },
      }
    : {};

  const zoomAt = (px: number, py: number, f: number) => {
    const S = st.current, el = wrap.current!;
    const s = S.target.s * f;
    const wx = (px - S.target.x) / S.target.s, wy = (py - S.target.y) / S.target.s;
    S.target = clamp({ s, x: px - wx * s, y: py - wy * s }, el.clientWidth, el.clientHeight);
  };

  return (
    <div
      ref={wrap} className={`garden-canvas ${interactive ? "is-interactive" : ""} ${className ?? ""}`} {...handlers}
      style={{ background: `linear-gradient(180deg, #${hex(mix(theme.skyTop, 0x0a1030, night * 0.8))}, #${hex(mix(theme.skyBottom, 0x24305a, night * 0.8))})` }}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? "Garden view. Drag or use arrow keys to move, scroll or + and − to zoom." : undefined}
      onKeyDown={interactive ? (e) => {
        const S = st.current, el = wrap.current!;
        const step = 60;
        const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
        if (moves[e.key]) S.target = clamp({ ...S.target, x: S.target.x + moves[e.key][0], y: S.target.y + moves[e.key][1] }, el.clientWidth, el.clientHeight);
        else if (e.key === "+" || e.key === "=") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 1.25);
        else if (e.key === "-") zoomAt(el.clientWidth / 2, el.clientHeight / 2, 0.8);
        else return;
        e.preventDefault();
      } : undefined}
    >
      <canvas ref={canvas} width={W} height={H} role="img" aria-label={label ?? `Pixel-art garden at stage ${progression.stage}: ${progression.stageName}`} />
      {tagged.map((pl, i) => (
        <button
          key={pl.obj.id} ref={(el) => { tagEls.current[i] = el; }} className={`garden-tag tag-${pl.obj.kind}`}
          onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
          onClick={() => { st.current.effects.push({ index: pl.index, start: performance.now() / 1000 }); onSelect?.(pl.obj); }}
        >
          {TAG_ICON[pl.obj.kind] ? `${TAG_ICON[pl.obj.kind]} ` : ""}{pl.obj.label}
        </button>
      ))}
      {hover && (
        <div className="garden-tooltip" style={{ left: hover.x + 14, top: hover.y + 10 }}>
          {hover.text}
        </div>
      )}
    </div>
  );
}

const hex = (c: number) => c.toString(16).padStart(6, "0");
