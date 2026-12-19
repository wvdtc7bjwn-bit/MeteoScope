import assert from "node:assert/strict";
import { HYPOCENTER_CROSS_IMAGE, HYPOCENTER_UNCERTAIN_IMAGE, setupHypocenterMarkerImages } from "../src/map/hypocenterMarker.js";

const images = new Map(), drawings = [];
const map = {
  hasImage: id => images.has(id),
  addImage: (id, image, options) => images.set(id, { image, options })
};
function makeCanvas() {
  const calls = [];
  drawings.push(calls);
  const context = Object.fromEntries(["scale", "beginPath", "setLineDash", "arc", "moveTo", "lineTo", "stroke"]
    .map(name => [name, (...args) => calls.push([name, ...args])]));
  context.getImageData = (...args) => args;
  return { getContext: () => context };
}
setupHypocenterMarkerImages(map, makeCanvas);
assert.deepEqual([...images.keys()], [HYPOCENTER_CROSS_IMAGE, HYPOCENTER_UNCERTAIN_IMAGE]);
assert.deepEqual(images.get(HYPOCENTER_CROSS_IMAGE), { image: [0, 0, 96, 96], options: { pixelRatio: 3 } });
assert.ok(drawings[0].some(([name]) => name === "lineTo"));
assert.ok(drawings[1].some(([name]) => name === "setLineDash"));
assert.equal(drawings[0].filter(([name]) => name === "stroke").length, 3);
setupHypocenterMarkerImages(map, makeCanvas);
assert.equal(drawings.length, 2, "Existing map images are reused");
console.log("Hypocenter marker images: OK");
