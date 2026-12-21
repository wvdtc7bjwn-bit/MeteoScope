import { createSpring, prefersReducedMotion } from "../vendor/glisse/spring.ts";
import { glassPullFeel, glassPullMotion, glassPullScale } from "./glassPullMotion.js";

// Glisse Button's press and rubber-band motion, adapted for native controls.
// https://github.com/0kzh/glisse/blob/main/src/internal/press.ts
const rest = [1, 1, 0, 0];
const tapTolerance = 10;

export function setupGlassButtonPull(control, connection) {
  const standalone = control.matches("button");
  const button = standalone ? control : control.querySelector(":scope > button");
  if (!button) return;

  let pointer = null;
  let draggedPointerId = null;
  const values = [...rest];

  const paint = () => {
    const [sx, sy, x, y] = values;
    if (!pointer && sx === 1 && sy === 1 && x === 0 && y === 0) {
      delete control.dataset.glassPulling;
      control.style.removeProperty("--glass-pull-scale");
      control.style.removeProperty("--glass-pull-icon-scale");
      control.style.removeProperty("--glass-pull-offset");
      connection?.update(control, true);
      return;
    }
    control.dataset.glassPulling = "";
    control.style.setProperty("--glass-pull-scale", `${sx} ${sy}`);
    if (control.id === "locate-button") {
      control.style.setProperty("--glass-pull-icon-scale", `${1 / sx} ${1 / sy}`);
    }
    control.style.setProperty("--glass-pull-offset", `${x}px ${y}px`);
    connection?.update(control);
  };
  const springs = values.map((value, index) =>
    createSpring(value, ...glassPullFeel("mouse").release, (next) => {
      values[index] = next;
      paint();
    })
  );

  function setPose(pose, [stiffness, damping]) {
    springs.forEach((spring, index) => {
      spring.tune(stiffness, damping);
      spring.set(pose[index]);
    });
  }

  function track(event) {
    if (event.pointerId !== pointer?.id) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.dragged ||= Math.hypot(dx, dy) > tapTolerance;
    if (pointer.reduceMotion) return;
    const { width, height, feel, canJoin } = pointer;
    const grow = canJoin ? Math.min(feel.grow, 6) : feel.grow;
    const base = 1 + grow / Math.max(width, height);
    const { stretch, offsetX, offsetY } = glassPullMotion(width, height, dx, dy, canJoin ? 2.2 : 5, canJoin ? 14 : 8);
    if (canJoin && pointer.dragged) connection.aim(control, dx, dy);
    const [sx, sy] = glassPullScale(canJoin ? stretch * 0.55 : stretch);
    setPose([base * sx, base * sy, offsetX, offsetY], feel.press);
  }

  function end(event) {
    if (!pointer || (event.type !== "blur" && event.pointerId !== pointer.id)) return;
    const { id, x, y, dragged, feel } = pointer;
    if (event.type === "pointerup" && (dragged || Math.hypot(event.clientX - x, event.clientY - y) > tapTolerance)) {
      draggedPointerId = id;
    }
    pointer = null;
    window.removeEventListener("blur", end);
    window.removeEventListener("pointerup", end, true);
    window.removeEventListener("pointercancel", end, true);
    setPose(rest, feel.release);
  }

  button.addEventListener("pointerdown", (event) => {
    if (button.ownerDocument.documentElement.dataset.glassEffects === "off") return;
    if (!event.isPrimary || event.button !== 0 || pointer || button.matches(":disabled, [aria-disabled='true']")) return;
    draggedPointerId = null;
    if (!standalone && !control.classList.contains("collapsed")) return;
    const width = control.offsetWidth;
    const height = control.offsetHeight;
    if (!width || !height) return;

    const reduceMotion = prefersReducedMotion();
    pointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      width,
      height,
      feel: glassPullFeel(event.pointerType),
      reduceMotion,
      canJoin: !reduceMotion && connection?.begin(control, values[2], values[3]),
      dragged: false
    };
    // Touch already captures implicitly. For mouse input, keep the release
    // and the locate button's long-press handler on the original button.
    if (event.pointerType !== "touch") button.setPointerCapture(event.pointerId);
    window.addEventListener("blur", end);
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
    track(event);
  });
  button.addEventListener("pointermove", track);
  button.addEventListener("lostpointercapture", end);
  button.addEventListener("click", (event) => {
    if (draggedPointerId === null || event.detail === 0 ||
      (event.pointerId !== undefined && event.pointerId !== draggedPointerId)) return;
    draggedPointerId = null;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}
