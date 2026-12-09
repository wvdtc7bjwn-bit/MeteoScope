const SOURCE = "kyoshin-observation-source";
const LAYER = "kyoshin-observation-circles";
const EMPTY = { type: "FeatureCollection", features: [] };

// Adapted from EQ-Signal's updateMapLibreKyoshinDots and indexed station lookup.
export function createKyoshinMapLayer(map) {
  let collection = EMPTY;
  let previousColors = "";
  let renderedSource;
  let renderedCollection;

  function sync(styleReady = false) {
    if (!map) return;
    let source = map.getSource(SOURCE);
    if (!source && collection === EMPTY) return;
    if (!source) {
      if (styleReady !== true && !map.isStyleLoaded()) return;
      map.addSource(SOURCE, { type: "geojson", data: collection });
      source = map.getSource(SOURCE);
    } else if (renderedSource !== source || renderedCollection !== collection) {
      source.setData(collection);
    }
    renderedSource = source;
    renderedCollection = collection;
    if (!map.getLayer(LAYER)) {
      map.addLayer({
        id: LAYER, type: "circle", source: SOURCE,
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2.4, 6, 3.2, 10, 5],
          "circle-stroke-color": "#0e1727",
          "circle-stroke-width": 0.6
        }
      }, map.getLayer("sample-circle") ? "sample-circle" : undefined);
    }
  }
  const restore = () => sync(true);
  map.on("style.load", restore);
  map.on("load", restore);
  map.on("idle", () => { if (!map.getSource(SOURCE)) sync(); });

  return (frame, stationTable) => {
    const colors = frame?.p.map(point => point.join(",")).join(";") ?? "";
    if (colors === previousColors) return;
    previousColors = colors;
    collection = colors ? {
      type: "FeatureCollection",
      features: frame.p.map(([index, r, g, b]) => ({
        type: "Feature",
        id: index,
        geometry: { type: "Point", coordinates: stationTable.rows[index].slice(2) },
        properties: { color: "rgb(" + [r, g, b].join(",") + ")" }
      }))
    } : EMPTY;
    sync();
  };
}
