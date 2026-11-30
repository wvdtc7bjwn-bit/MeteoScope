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
    },
    paint: {
      "icon-opacity": 1,
      "icon-opacity-transition": { duration: 750, delay: 0 }
    }
  });
}

export function setupTsunamiObservationBarImages(map, features) {
  for (const { properties } of features) {
    const height = properties?.[barHeightProperty];
    if (!height) continue;
    const { color } = properties;
    const imageId = `${imagePrefix}${color}-${height}`;
    if (map.hasImage(imageId)) continue;

    const canvas = document.createElement("canvas");
    const pixelRatio = 2;
    canvas.width = 14 * pixelRatio;
    canvas.height = height * pixelRatio;
    const context = canvas.getContext("2d");
    if (!context) continue;
    context.scale(pixelRatio, pixelRatio);
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(7, 6);
    context.lineTo(7, height - 6);
    for (const [lineWidth, stroke] of [[11, "#152338"], [8, "#e6f5ff"], [5, color]]) {
      context.lineWidth = lineWidth;
      context.strokeStyle = stroke;
      context.stroke();
    }
    map.addImage(imageId, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio });
  }
}
