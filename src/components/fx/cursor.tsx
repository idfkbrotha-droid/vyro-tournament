"use client";

import { useEffect, useRef } from "react";
import { onPointer, pointer } from "@/lib/pointer";

const INTERACTIVE = "a, button, [role='button'], [role='tab'], [role='menuitem'], summary, label[for]";
const TEXT = "input, textarea, [contenteditable='true']";

/**
 * Custom cursor: a sharp dot that tracks the pointer exactly, and a trailing
 * circle that tints everything underneath it yellow (mix-blend-mode: color).
 */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const tint = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches) return;

    const root = document.documentElement;
    root.classList.add("vy-cursor");

    let hx = pointer.x;
    let hy = pointer.y;
    let scale = 1;
    let dotScale = 1;
    let targetScale = 1;
    let targetDot = 1;
    let frame = 0;
    let seen = false;
    let overText = false;
    let overAction = false;

    // pointerover fires only when the element under the pointer changes
    function onOver(e: PointerEvent) {
      const under = e.target instanceof Element ? e.target : null;
      overText = !!under?.closest(TEXT);
      overAction = !overText && !!under?.closest(INTERACTIVE);
    }
    document.addEventListener("pointerover", onOver, { passive: true });

    function show(visible: boolean) {
      const value = visible ? "1" : "0";
      for (const el of [dot.current, tint.current, ring.current]) {
        if (el) el.style.opacity = value;
      }
    }

    function tick() {
      frame = requestAnimationFrame(tick);
      hx += (pointer.x - hx) * 0.22;
      hy += (pointer.y - hy) * 0.22;
      scale += (targetScale - scale) * 0.18;
      dotScale += (targetDot - dotScale) * 0.25;

      if (dot.current) {
        dot.current.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0) scale(${dotScale})`;
      }
      const halo = `translate3d(${hx}px, ${hy}px, 0) scale(${scale})`;
      if (tint.current) tint.current.style.transform = halo;
      if (ring.current) ring.current.style.transform = halo;
    }

    const off = onPointer(() => {
      if (!seen && pointer.active) {
        seen = true;
        hx = pointer.x;
        hy = pointer.y;
      }
      show(pointer.active);
      targetScale = pointer.down ? 0.7 : overAction ? 1.45 : overText ? 0.55 : 1;
      targetDot = overAction ? 0.5 : pointer.down ? 1.8 : 1;
    });

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      off();
      document.removeEventListener("pointerover", onOver);
      root.classList.remove("vy-cursor");
    };
  }, []);

  return (
    <>
      <div ref={tint} className="vy-cursor-tint" aria-hidden />
      <div ref={ring} className="vy-cursor-ring" aria-hidden />
      <div ref={dot} className="vy-cursor-dot" aria-hidden />
    </>
  );
}
