import assert from "node:assert/strict";

import { buildRadarFrames, findAmedasRadarFrame, findLatestRadarObservationIndex } from "../src/jma/radar.js";

const nowcastTimes = [
  { basetime: "20260929000000", validtime: "20260929000000", elements: ["hrpns"] },
  { basetime: "20260929000500", validtime: "20260929000500", elements: ["hrpns"] }
];
const rainfallTimes = [
  {
    basetime: "20260929001000",
    validtime: "20260929010500",
    member: "immed",
    elements: ["rasrf"]
  },
  {
    basetime: "20260929001000",
    validtime: "20260929020500",
    member: "immed",
    elements: ["rasrf"]
  },
  {
    basetime: "20260929001000",
    validtime: "20260929030500",
    member: "immed",
    elements: ["other"]
  }
];

const frames = buildRadarFrames(nowcastTimes, rainfallTimes);
const latestObservationIndex = findLatestRadarObservationIndex(frames);
const nowcastForecasts = frames.filter((frame) => frame.isForecast && !frame.isShortTermRainfallForecast);
const shortTermForecasts = frames.filter((frame) => frame.isShortTermRainfallForecast);

assert.equal(latestObservationIndex, 1);
assert.equal(nowcastForecasts.length, 12);
assert.equal(shortTermForecasts.length, 1);
assert.equal(shortTermForecasts[0].validtime, "20260929020500");
assert.equal(shortTermForecasts[0].member, "immed");
assert.match(
  shortTermForecasts[0].radarTileUrl,
  /\/jmatile\/data\/rasrf\/20260929001000\/immed\/20260929020500\/surf\/rasrf\/\{z\}\/\{x\}\/\{y\}\.png$/
);
assert.equal(frames.at(-1), shortTermForecasts[0]);

const observationAtMidnight = {
  validtime: "20260928150000",
  radarTileUrl: "observed-at-midnight"
};
assert.equal(findAmedasRadarFrame([observationAtMidnight], "20260929000000"), observationAtMidnight);
assert.equal(findAmedasRadarFrame(frames, "20260929090500"), frames[latestObservationIndex]);
assert.equal(findAmedasRadarFrame(frames, "20260929091000"), null, "Do not match a forecast at the same time");
assert.equal(findAmedasRadarFrame(frames, "20260929090300"), null, "Do not substitute a nearby frame");
assert.equal(findAmedasRadarFrame(frames, null), null);

console.log("Radar forecast timeline tests passed.");
