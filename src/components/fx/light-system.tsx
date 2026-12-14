"use client";

import { useEffect } from "react";
import { onPointer, pointer } from "@/lib/pointer";

const REACH = 620;

/**
 * Virtual lighting. The pointer is treated as a light source: every `.lit`
 * element gets the light's position in its own coordinate space, which its
 * rim highlight is drawn from.
 */
export function LightSystem() {
  useEffect(() => {
    let frame = 0;
    let dirty = true;

    function update() {
      frame = 0;
      if (!dirty) return;
      dirty = false;

      const nodes = document.querySelectorAll<HTMLElement>(".lit");
      // read every rect first, then write, so layout is only computed once
      const rects = Array.from(nodes, (el) => el.getBoundingClientRect());
      nodes.forEach((el, index) => {
        const rect = rects[index];
        if (rect.bottom < -200 || rect.top > window.innerHeight + 200) return;

        // distance from the light to the nearest point of the element
        const nx = Math.max(rect.left, Math.min(pointer.x, rect.right));
        const ny = Math.max(rect.top, Math.min(pointer.y, rect.bottom));
        const dist = Math.hypot(pointer.x - nx, pointer.y - ny);
        const intensity = pointer.active ? Math.max(0, 1 - dist / REACH) : 0;

        el.style.setProperty("--lx", `${pointer.x - rect.left}px`);
        el.style.setProperty("--ly", `${pointer.y - rect.top}px`);
        el.style.setProperty("--li", intensity.toFixed(3));
      });
    }

    function schedule() {
      dirty = true;
      if (!frame) frame = requestAnimationFrame(update);
    }

    const off = onPointer(schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      off();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return null;
}
