/* Menu morph geometry adapted from Glisse's src/menu.tsx (0kzh/glisse, MIT).
   Keep the trigger's side and foot anchored as the existing map panel grows up. */
const FALL = [0, 0.02, 0.07, 0.13, 0.21, 0.3, 0.38, 0.47, 0.56, 0.65, 0.73, 0.82, 0.89, 0.95, 0.99, 1, 0.98, 0.92, 0.78, 0.5, 0];
const INSET = [0, 0.07, 0.24, 0.46, 0.69, 0.88, 1, 0.98, 0.89, 0.8, 0.72, 0.64, 0.57, 0.52, 0.42, 0.31, 0.21, 0.1, 0, 0, 0];
const TILT = [0, 0.4, 0.8, 4.5, 9.5, 11.1, 10.1, 8.4, 6.8, 4.9, 2.9, 1.9, 1.1, 0.2, 0, 0, 0, 0, 0, 0, 0];
const LEAN = Math.max(...TILT);
const clamp = (value) => Math.min(1, Math.max(0, value));

function curve(points, at) {
  const index = Math.min(points.length - 2, Math.floor(at * (points.length - 1)));
  return points[index] + (points[index + 1] - points[index]) * (at * (points.length - 1) - index);
}

export function mapMenuPose(value, from, to, trailing, leaving, anchorTop = false) {
  const t = clamp(value);
  const dip = t < 0.4 ? Math.sin((Math.PI * t) / 0.4) ** 2 : 0;
  const grown = clamp((t - 0.27) / 0.73) ** 1.45;
  const width = from.width * (1 - 0.32 * dip) + (to.width - from.width) * grown;
  const rise = Math.min(1.85 * from.height, 0.3 * Math.max(0, to.height - from.height)) * curve(FALL, t);
  const tall = Math.min(width * (1 + 0.45 * clamp(t / 0.18) * clamp((0.9 - t) / 0.4)), to.height - rise);
  const height = Math.min(to.height, Math.max(from.height * (1 - 0.2 * dip) + (to.height - from.height) * grown, tall));
  const inset = 0.41 * from.width * curve(INSET, t);
  const left = trailing ? to.width - width - inset : inset;
  const top = anchorTop ? rise : to.height - rise - height;
  const tilt = curve(TILT, t);
  const lean = (trailing ? -tilt : tilt) * (anchorTop ? -1 : 1);
  const roundness = Math.min(width, height) / 2;
  const corner = roundness + (to.radius - roundness) * clamp((t - 0.9) / 0.09) ** 2;
  const egg = tilt / LEAN;
  const head = corner + (0.38 * height - corner) * egg;
  const foot = corner + (0.62 * height - corner) * egg;
  const corners = (scale) => `${corner / scale}px / ${head / scale}px ${head / scale}px ${foot / scale}px ${foot / scale}px`;

  const x = left + width / 2;
  const y = top + height / 2;
  const glyphX = x - (trailing ? to.width - from.width / 2 : from.width / 2);
  const glyphY = y - (anchorTop ? from.height / 2 : to.height - from.height / 2);
  const scale = Math.min(1, (1.3 * width) / to.width);
  const across = left + (width - to.width * scale) / 2;
  const start = anchorTop ? top : top + height - to.height * scale;
  const hidden = Math.max(0, to.height - height / scale);
  return {
    width, height, left, top, lean,
    radius: corners(1),
    glassMix: grown,
    glyphOpacity: 1 - clamp((t - 0.06) / 0.16),
    glyphTransform: `translate(${glyphX}px, ${glyphY}px) rotate(${lean}deg) scale(${width / from.width})`,
    contentOpacity: leaving ? clamp((t - 0.55) / 0.45) : clamp((t - 0.3) / 0.4),
    contentTransform: `translate(${x}px, ${y}px) rotate(${lean}deg) translate(${across - x}px, ${start - y}px) scale(${scale})`,
    contentClip: `inset(${anchorTop ? 0 : hidden}px ${to.width - (left + width - across) / scale}px ${anchorTop ? hidden : 0}px ${(left - across) / scale}px round ${corners(scale)})`,
    contentBlur: t < 0.3 || t === 1 ? "none" : `blur(${6 * (1 - grown)}px)`
  };
}
