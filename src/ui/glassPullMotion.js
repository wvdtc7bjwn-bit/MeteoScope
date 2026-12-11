// Glisse's press geometry, from src/internal/press.ts (MIT).
const mouse = { grow: 6, press: [417.6, 29.2], release: [230, 23.7] };
const touch = { grow: 15, press: [515, 27.3], release: [250, 11.8] };

export const glassPullFeel = (pointerType) => pointerType === "mouse" ? mouse : touch;

export function glassPullMotion(width, height, dx, dy, resistance = 5, travel = 8) {
  const x = dx / (width / height);
  const length = Math.hypot(x, dy);
  if (!length) return { stretch: 0, offsetX: 0, offsetY: 0 };

  const nx = x / length;
  const ny = dy / length;
  const rubber = 1 - 1 / (1 + length / (resistance * width));
  return {
    stretch: (6 / height) * rubber * (Math.abs(nx) - Math.abs(ny)),
    offsetX: nx * travel * rubber,
    offsetY: ny * travel * rubber
  };
}

export function glassPullScale(stretch) {
  const longer = 1 + Math.abs(stretch);
  return stretch < 0 ? [1 / longer, longer] : [longer, 1 / longer];
}
