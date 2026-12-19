export const HYPOCENTER_CROSS_IMAGE = "hypocenter-cross";
export const HYPOCENTER_UNCERTAIN_IMAGE = "hypocenter-uncertain";

// Draw at 3× resolution so the diagonal edges remain smooth on high-DPI maps.
export function setupHypocenterMarkerImages(map, makeCanvas = () => document.createElement("canvas")) {
  const size = 32, ratio = 3;
  for (const [id, uncertain] of [[HYPOCENTER_CROSS_IMAGE, false], [HYPOCENTER_UNCERTAIN_IMAGE, true]]) {
    if (map.hasImage(id)) continue;
    const canvas = makeCanvas();
    canvas.width = canvas.height = size * ratio;
    const context = canvas.getContext("2d");
    if (!context) continue;
    context.scale(ratio, ratio);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    if (uncertain) {
      context.setLineDash([5, 4]);
      context.arc(16, 16, 9, 0, Math.PI * 2);
    } else {
      context.moveTo(7, 7); context.lineTo(25, 25);
      context.moveTo(25, 7); context.lineTo(7, 25);
    }
    for (const [color, width] of [["#471b22", 7], ["#fff5ed", 5.5], ["#e3342f", 3.5]]) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke();
    }
    map.addImage(id, context.getImageData(0, 0, size * ratio, size * ratio), { pixelRatio: ratio });
  }
}
