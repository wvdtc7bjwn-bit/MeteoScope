export const TSUNAMI_OBSERVATION_BAR_LAYER_ID = "sample-tsunami-observation-bar";
const imagePrefix = "tsunami-observation-bar-";
const barHeightProperty = "tsunamiObservationBarHeight";

export function addTsunamiObservationBarLayer(map, source) {
  map.addLayer({
    id: TSUNAMI_OBSERVATION_BAR_LAYER_ID,
    type: "symbol",
    source,
    filter: [">", ["coalesce", ["get", barHeightProperty], 0], 0],
    layout: {
      "icon-image": ["concat", imagePrefix, ["get", "color"], "-", ["to-string", ["get", barHeightProperty]]],
      "icon-anchor": "bottom",
      "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.6, 8, 1],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
      "symbol-sort-key": ["-", 0, ["get", barHeightProperty]]
    }
  });
}

export function setupTsunamiObservationBarImages(map, features) {
  for (const { properties } of features) {
    const height = properties?.[barHeightProperty];
    if (!Number.isFinite(height) || height <= 0) continue;
    const { color } = properties;
    const imageId = `${imagePrefix}${color}-${height}`;
    if (map.hasImage(imageId)) continue;

    const canvas = document.createElement("canvas");
    const pixelRatio = 2;
    canvas.width = 14 * pixelRatio;
    canvas.height = Math.ceil(height * pixelRatio);
    const context = canvas.getContext("2d");
    if (!context) continue;
    context.lineCap = "round";
    const top = canvas.height - height * pixelRatio;
    for (const [lineWidth, stroke] of [[11, "#152338"], [8, "#e6f5ff"], [5, color]]) {
      const width = lineWidth * 1.15;
      const capDiameter = Math.min(width, height / 2);
      const endPadding = capDiameter / 2;
      context.setTransform(pixelRatio * width / capDiameter, 0, 0, pixelRatio, canvas.width / 2, top);
      context.beginPath();
      context.moveTo(0, endPadding);
      context.lineTo(0, height - endPadding);
      context.lineWidth = capDiameter;
      context.strokeStyle = stroke;
      context.stroke();
    }
    map.addImage(imageId, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio });
  }
}
