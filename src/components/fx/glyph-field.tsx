"use client";

import { useEffect, useRef } from "react";
import { onPointer, pointer } from "@/lib/pointer";

const GLYPHS = "#+*@%&$=/\\<>{}[]!?;:~^".split("");
const CELL = 30;
const HALF = CELL / 2;
const RADIUS = 150;
const QUARTER = Math.PI / 2;
const TURN = Math.PI * 2;
const IDLE_ALPHA = 0.11;

/**
 * Full-viewport field of code symbols. Glyphs near the pointer spin, scramble
 * and light up yellow; when the pointer leaves they settle back onto the
 * nearest quarter turn and fade.
 *
 * Resting glyphs live on an offscreen canvas that is blitted once per frame,
 * so only the handful of glyphs that are actually moving get redrawn.
 */
export function GlyphField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const still = document.createElement("canvas");
    const stillCtx = still.getContext("2d");
    if (!canvas || !ctx || !stillCtx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const family =
      getComputedStyle(document.documentElement).getPropertyValue("--font-code").trim() ||
      "monospace";
    const font = `500 14px ${family}`;

    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let width = 0;
    let height = 0;
    let glyph = new Uint8Array(0);
    let rot = new Float32Array(0);
    let vel = new Float32Array(0);
    let heat = new Float32Array(0);
    let swapAt = new Float32Array(0);
    let live = new Uint8Array(0);
    let active: number[] = [];

    const randomGlyph = () => Math.floor(Math.random() * GLYPHS.length);

    function drawGlyph(
      target: CanvasRenderingContext2D,
      i: number,
      alpha: number,
      color: string,
      scale: number,
    ) {
      const x = (i % cols) * CELL + HALF;
      const y = Math.floor(i / cols) * CELL + HALF;
      target.setTransform(dpr, 0, 0, dpr, 0, 0);
      target.clearRect(x - HALF, y - HALF, CELL, CELL);
      const cos = Math.cos(rot[i]) * scale * dpr;
      const sin = Math.sin(rot[i]) * scale * dpr;
      target.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
      target.globalAlpha = alpha;
      target.fillStyle = color;
      target.fillText(GLYPHS[glyph[i]], 0, 0);
    }

    function prepare(target: CanvasRenderingContext2D) {
      target.font = font;
      target.textAlign = "center";
      target.textBaseline = "middle";
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      for (const c of [canvas!, still]) {
        c.width = Math.floor(width * dpr);
        c.height = Math.floor(height * dpr);
      }
      prepare(ctx!);
      prepare(stillCtx!);

      cols = Math.ceil(width / CELL) + 1;
      rows = Math.ceil(height / CELL) + 1;
      const count = cols * rows;
      glyph = new Uint8Array(count);
      rot = new Float32Array(count);
      vel = new Float32Array(count);
      heat = new Float32Array(count);
      swapAt = new Float32Array(count);
      live = new Uint8Array(count);
      active = [];
      for (let i = 0; i < count; i++) {
        glyph[i] = randomGlyph();
        drawGlyph(stillCtx!, i, IDLE_ALPHA, "#c9a63a", 1);
      }
    }

    function wake(i: number) {
      if (live[i]) return;
      live[i] = 1;
      active.push(i);
    }

    let frame = 0;
    let last = performance.now();
    let running = true;

    function tick(now: number) {
      if (!running) return;
      frame = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      // A glyph flips on its own now and then so the field never sits still.
      if (!reduced && Math.random() < 0.5) {
        const i = Math.floor(Math.random() * glyph.length);
        vel[i] += (Math.random() > 0.5 ? 1 : -1) * 7;
        glyph[i] = randomGlyph();
        heat[i] = Math.max(heat[i], 0.3);
        wake(i);
      }

      // Wake only the cells inside the pointer's bounding box.
      const px = pointer.x;
      const py = pointer.y;
      if (pointer.active) {
        const c0 = Math.max(0, Math.floor((px - RADIUS) / CELL));
        const c1 = Math.min(cols - 1, Math.ceil((px + RADIUS) / CELL));
        const r0 = Math.max(0, Math.floor((py - RADIUS) / CELL));
        const r1 = Math.min(rows - 1, Math.ceil((py + RADIUS) / CELL));
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) wake(r * cols + c);
        }
      }

      ctx!.setTransform(1, 0, 0, 1, 0, 0);
      ctx!.globalAlpha = 1;
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
      ctx!.drawImage(still, 0, 0);

      let kept = 0;
      for (let n = 0; n < active.length; n++) {
        const i = active[n];
        const c = i % cols;
        const r = Math.floor(i / cols);

        let near = 0;
        if (pointer.active) {
          const dx = c * CELL + HALF - px;
          const dy = r * CELL + HALF - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < RADIUS * RADIUS) near = 1 - Math.sqrt(d2) / RADIUS;
        }

        let settled = false;
        if (near > 0) {
          // under the pointer: keep turning, keep scrambling
          const dir = (r + c) % 2 === 0 ? 1 : -1;
          const target = dir * (3 + near * 11);
          vel[i] += (target - vel[i]) * Math.min(1, dt * 10);
          heat[i] = Math.max(heat[i], near);
          if (now > swapAt[i]) {
            glyph[i] = randomGlyph();
            swapAt[i] = now + 70 + Math.random() * 160 * (1.2 - near);
          }
        } else {
          heat[i] = Math.max(0, heat[i] - dt * 0.75);
          vel[i] *= Math.exp(-dt * 3.2);
          if (Math.abs(vel[i]) < 0.6) {
            const rest = Math.round(rot[i] / QUARTER) * QUARTER;
            rot[i] += (rest - rot[i]) * Math.min(1, dt * 9);
            if (heat[i] === 0 && Math.abs(vel[i]) < 0.05 && Math.abs(rest - rot[i]) < 0.01) {
              rot[i] = ((rest % TURN) + TURN) % TURN;
              vel[i] = 0;
              settled = true;
            }
          }
        }
        rot[i] += vel[i] * dt;

        if (settled) {
          // hand the glyph back to the resting layer
          live[i] = 0;
          drawGlyph(stillCtx!, i, IDLE_ALPHA, "#c9a63a", 1);
          drawGlyph(ctx!, i, IDLE_ALPHA, "#c9a63a", 1);
        } else {
          const h = heat[i];
          drawGlyph(
            ctx!,
            i,
            Math.min(1, IDLE_ALPHA + h * 0.9),
            h > 0.02 ? "#ffd21f" : "#c9a63a",
            1 + h * 0.35,
          );
          active[kept++] = i;
        }
      }
      active.length = kept;
    }

    function onVisibility() {
      running = !document.hidden;
      cancelAnimationFrame(frame);
      if (running) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    resize();
    const off = onPointer(() => {});
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    frame = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      off();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={ref} className="vy-glyphs" aria-hidden />;
}
