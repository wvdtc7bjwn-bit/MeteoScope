import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { findMapPopupPosition } from "../src/map/mapPopupPosition.js";

function assertClear(position, obstructions) {
  assert.ok(position);
  for (const panel of obstructions) {
    assert.ok(position.x + position.width <= panel.left || position.x >= panel.right
      || position.y + position.height <= panel.top || position.y >= panel.bottom);
  }
}

const portrait = { viewportWidth: 525, viewportHeight: 613, width: 244, height: 205, point: { x: 142, y: 286 } };
const summary = [
  { left: 67, top: 412, right: 457, bottom: 537 },
  { left: 67, top: 536, right: 457, bottom: 605 },
  { left: 264, top: 18, right: 513, bottom: 60 }
];
const overSummary = findMapPopupPosition({ ...portrait, obstructions: summary });
assertClear(overSummary, summary);
assert.equal(overSummary.height, portrait.height);

const controls = [
  { left: 18, top: 297, right: 61, bottom: 340 },
  { left: 18, top: 349, right: 61, bottom: 392 },
  { left: 464, top: 297, right: 507, bottom: 340 },
  { left: 464, top: 349, right: 507, bottom: 392 }
];
for (const x of [26, 482]) {
  const obstructions = [...summary, ...controls];
  const betweenControls = findMapPopupPosition({ ...portrait, point: { x, y: 400 }, obstructions });
  assertClear(betweenControls, obstructions);
  assert.equal(betweenControls.height, portrait.height);
}

const details = [...summary, { left: 11, top: 164, right: 514, bottom: 605 }];
const overDetails = findMapPopupPosition({ ...portrait, obstructions: details });
assertClear(overDetails, details);
assert.ok(overDetails.height >= 80 && overDetails.height < portrait.height);
assert.equal(findMapPopupPosition({
  ...portrait, obstructions: [{ left: 0, top: 45, right: 525, bottom: 613 }]
}), null, "A card is hidden when there is no readable space outside the panels");

const sidePanel = [{ left: 12, top: 75, right: 402, bottom: 380 }];
const landscape = findMapPopupPosition({
  ...portrait, viewportWidth: 770, viewportHeight: 392, obstructions: sidePanel
});
assertClear(landscape, sidePanel);
assert.ok(landscape.x > sidePanel[0].right);
assert.equal(landscape.height, portrait.height);

const narrow = findMapPopupPosition({
  viewportWidth: 320, viewportHeight: 568, width: 244, height: 260,
  point: { x: 300, y: 260 }, obstructions: []
});
assert.ok(narrow && narrow.x >= 12 && narrow.x + narrow.width <= 308);
const popupStyles = await readFile(new URL("../src/styles/05-map-controls.css", import.meta.url), "utf8");
assert.match(popupStyles, /\.map-detail-card\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0, 1fr\)/u);
assert.match(popupStyles, /\.earthquake-map-popup-facts > div\s*\{[\s\S]*?min-width:\s*0/u);
assert.match(popupStyles, /\.earthquake-map-popup-facts :is\(dt, dd\),[\s\S]*?white-space:\s*normal;[\s\S]*?overflow-wrap:\s*anywhere/u);

console.log("Map cards: summary, bottom navigation, detail sheet, portrait and landscape clearances passed.");
