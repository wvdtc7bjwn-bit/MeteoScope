import { shapeOf } from "../vendor/glisse/lens.ts";

const reach = 17;
const svgNamespace = "http://www.w3.org/2000/svg";

function ellipse(control) {
  if (control.hidden || control.hasAttribute("data-map-menu-morph") ||
      control.matches("section:not(.collapsed)")) return null;
  const { x, y, width, height } = control.getBoundingClientRect();
  if (!width || !height) return null;
  return { x: x + width / 2, y: y + height / 2, rx: width / 2, ry: height / 2 };
}

function roundControl(control) {
  const style = getComputedStyle(control);
  const shape = shapeOf(control, style);
  if (!shape || style.visibility !== "visible" || Number(style.opacity) <= 0 ||
      Math.abs(shape.width - shape.height) > 2 || shape.radius < Math.min(shape.width, shape.height) * 0.47) return null;
  return ellipse(control);
}

function connectionPath(first, second, angle, opening) {
  const left = Math.floor(Math.min(first.x - first.rx, second.x - second.rx)) - 1;
  const top = Math.floor(Math.min(first.y - first.ry, second.y - second.ry)) - 1;
  const width = Math.ceil(Math.max(first.x + first.rx, second.x + second.rx)) - left + 1;
  const height = Math.ceil(Math.max(first.y + first.ry, second.y + second.ry)) - top + 1;

  function point(shape, bearing) {
    const cos = Math.cos(bearing);
    const sin = Math.sin(bearing);
    const length = Math.hypot(shape.rx * sin, shape.ry * cos);
    return {
      x: shape.x - left + shape.rx * cos,
      y: shape.y - top + shape.ry * sin,
      tx: -shape.rx * sin / length,
      ty: shape.ry * cos / length
    };
  }

  const pair = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const coords = ({ x, y }) => pair(x, y);
  const firstTop = point(first, angle - opening);
  const secondTop = point(second, angle + Math.PI + opening);
  const secondBottom = point(second, angle + Math.PI - opening);
  const firstBottom = point(first, angle + opening);

  // Each curve leaves and arrives tangent to the adjoining button.
  function curve(from, to) {
    const handle = Math.min(first.rx, first.ry, second.rx, second.ry, Math.hypot(to.x - from.x, to.y - from.y) * 0.52);
    return `C ${pair(from.x + from.tx * handle, from.y + from.ty * handle)} ${pair(to.x - to.tx * handle, to.y - to.ty * handle)} ${coords(to)}`;
  }
  const arc = (shape, to) => `A ${pair(shape.rx, shape.ry)} 0 1 1 ${coords(to)}`;
  const path = `M ${coords(firstTop)} ${curve(firstTop, secondTop)} ${arc(second, secondBottom)} ${curve(secondBottom, firstBottom)} ${arc(first, firstTop)} Z`;
  return { left, top, width, height, path };
}

export function setupMapGlassConnection(root, controls, onChange) {
  if (!root || !CSS.supports("clip-path", 'path("M 0 0 L 1 0 L 0 1 Z")')) return;
  const overlay = document.createElement("div");
  overlay.className = "map-glass-connection";
  overlay.hidden = true;
  overlay.setAttribute("aria-hidden", "true");
  const fill = document.createElement("div");
  const outline = document.createElementNS(svgNamespace, "svg");
  const rim = document.createElementNS(svgNamespace, "path");
  outline.append(rim);
  overlay.append(fill, outline);
  root.append(overlay);
  let gesture = null;
  let pair = [];
  let frame = 0;

  function join(first, second) {
    if (pair[0] === first && pair[1] === second) return;
    pair.forEach((control) => delete control.dataset.mapGlassJoined);
    pair = second ? [first, second] : [];
    pair.forEach((control) => { control.dataset.mapGlassJoined = ""; });
    overlay.hidden = !second;
    onChange();
  }

  function reset() {
    gesture = null;
    join();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });

  function paint() {
    frame = 0;
    if (!gesture?.direction) return;
    const { control, nearby, origin, direction } = gesture;
    const first = ellipse(control);
    if (!first) return reset();
    let closest;
    let closestGap = reach;
    for (const candidate of nearby) {
      const second = ellipse(candidate);
      if (!second) continue;
      const dx = second.x - first.x;
      const dy = second.y - first.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 1) continue;
      const nx = dx / distance;
      const ny = dy / distance;
      if (direction.x * nx + direction.y * ny < 0.55) continue;
      const approach = (first.x - origin.x) * nx + (first.y - origin.y) * ny;
      if (approach <= 0.8) continue;
      const radius = (first.rx + second.rx) * nx ** 2 + (first.ry + second.ry) * ny ** 2;
      const gap = distance - radius;
      if (gap >= closestGap || distance < radius * 0.35) continue;
      closestGap = gap;
      const overlap = Math.acos(Math.min(1, distance / radius));
      const strength = Math.min(1, (approach - 0.8) / 5) * Math.min(1, 1 - gap / reach);
      const opening = Math.max(overlap + 0.04, 0.04 + 1.04 * strength);
      closest = { candidate, second, angle: Math.atan2(dy, dx), opening };
    }
    if (!closest) return join();
    const { candidate, second, angle, opening } = closest;
    const { left, top, width, height, path } = connectionPath(first, second, angle, opening);
    const bounds = root.getBoundingClientRect();
    overlay.style.left = `${left - bounds.left}px`;
    overlay.style.top = `${top - bounds.top}px`;
    overlay.style.width = `${width}px`;
    overlay.style.height = `${height}px`;
    fill.style.clipPath = `path("${path}")`;
    rim.setAttribute("d", path);
    join(control, candidate);
  }

  return {
    begin(control, offsetX, offsetY) {
      reset();
      const origin = roundControl(control);
      if (!origin) return false;
      origin.x -= offsetX;
      origin.y -= offsetY;
      const nearby = controls.filter((candidate) => {
        if (candidate === control) return false;
        const shape = roundControl(candidate);
        return shape && Math.hypot(shape.x - origin.x, shape.y - origin.y) < shape.rx + origin.rx + reach + 34;
      });
      if (!nearby.length) return false;
      const style = getComputedStyle(control);
      overlay.style.setProperty("--map-connection-fill", style.backgroundColor);
      overlay.style.setProperty("--map-connection-edge", style.borderTopColor);
      overlay.style.setProperty("--map-connection-blur", style.getPropertyValue("--map-glass-soften").trim() || "none");
      gesture = { control, origin, nearby };
      return true;
    },
    aim(control, x, y) {
      if (gesture?.control !== control) return;
      const length = Math.hypot(x, y);
      gesture.direction = length ? { x: x / length, y: y / length } : null;
      if (!gesture.direction) join();
    },
    update(control, atRest) {
      if (gesture?.control !== control) return;
      if (atRest) reset();
      else if (gesture.direction && !frame) frame = requestAnimationFrame(paint);
    }
  };
}
