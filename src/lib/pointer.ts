/**
 * One shared pointer for every effect on the page (cursor, glyph field,
 * lighting, 3D scene) so they all read the same position from one listener.
 */
export const pointer = {
  x: -9999,
  y: -9999,
  /** normalised to -1..1 from the viewport centre */
  nx: 0,
  ny: 0,
  active: false,
  down: false,
};

type Listener = () => void;
const listeners = new Set<Listener>();
let attached = false;

function emit() {
  listeners.forEach((fn) => fn());
}

function attach() {
  if (attached || typeof window === "undefined") return;
  attached = true;

  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ny = (e.clientY / window.innerHeight) * 2 - 1;
      pointer.active = true;
      emit();
    },
    { passive: true },
  );
  window.addEventListener("pointerdown", () => {
    pointer.down = true;
    emit();
  });
  window.addEventListener("pointerup", () => {
    pointer.down = false;
    emit();
  });
  document.documentElement.addEventListener("pointerleave", () => {
    pointer.active = false;
    emit();
  });
  window.addEventListener("blur", () => {
    pointer.active = false;
    emit();
  });
}

/** Subscribe to pointer changes. Returns an unsubscribe function. */
export function onPointer(fn: Listener) {
  attach();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
