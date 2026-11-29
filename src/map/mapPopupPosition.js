const MARGIN = 12;
const PANEL_GAP = 8;
const MIN_READABLE_HEIGHT = 80;

export function findMapPopupPosition({ viewportWidth, viewportHeight, width, height, point, obstructions }) {
  const left = MARGIN;
  const right = viewportWidth - MARGIN;
  const top = MARGIN;
  const bottom = viewportHeight - MARGIN;
  if (width <= 0 || width > right - left || height <= 0) return null;

  const preferredX = point.x + 18 + width <= right ? point.x + 18 : point.x - width - 18;
  const blocks = obstructions.map((rect) => ({
    left: Math.floor(rect.left) - PANEL_GAP,
    right: Math.ceil(rect.right) + PANEL_GAP,
    top: Math.floor(rect.top) - PANEL_GAP,
    bottom: Math.ceil(rect.bottom) + PANEL_GAP
  })).sort((a, b) => a.top - b.top);
  const xPositions = new Set([preferredX, point.x - width - 18, point.x + 18, left, right - width,
    ...blocks.flatMap((block) => [block.left - width, block.right])]
    .map((x) => Math.round(Math.min(right - width, Math.max(left, x)))));
  let best = null;
  let bestDistance = Infinity;

  for (const x of xPositions) {
    const spans = [];
    let start = top;
    for (const block of blocks) {
      if (x >= block.right || x + width <= block.left || block.bottom <= start) continue;
      spans.push([start, Math.min(block.top, bottom)]);
      start = Math.max(start, block.bottom);
    }
    spans.push([start, bottom]);

    for (const [start, end] of spans) {
      const visibleHeight = Math.min(height, end - start);
      if (visibleHeight < Math.min(height, MIN_READABLE_HEIGHT) || visibleHeight < (best?.height ?? 0)) continue;
      for (const preferredY of [point.y - visibleHeight - 14, point.y + 18]) {
        const y = Math.round(Math.min(end - visibleHeight, Math.max(start, preferredY)));
        const distance = (x - preferredX) ** 2 + (y - preferredY) ** 2;
        if (visibleHeight === best?.height && distance >= bestDistance) continue;
        best = { x, y, width, height: visibleHeight };
        bestDistance = distance;
      }
    }
  }
  return best;
}
