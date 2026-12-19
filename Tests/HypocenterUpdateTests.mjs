import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { parseHypocenterUpdateReport } from "../src/jma/earthquakeXml.js";
import { applyHypocenterUpdates, isSameEarthquake, mergeRealtimeEarthquakes } from "../src/earthquake/realtimeEarthquake.js";
import { parseJmaXmlHypocenterReport, readJmaXmlDay } from "../workers/earthquake-realtime/src/jmaXmlHypocenters.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";

globalThis.DOMParser = DOMParser;
const id = "20210320201026";
const xml = ({ eventId = id, type = "発表", status = "通常" } = {}) => `
  <Report><Control><Status>${status}</Status></Control>
  <Head><EventID>${eventId}</EventID><ReportDateTime>2021-03-20T20:20:00+09:00</ReportDateTime>
  <InfoType>${type}</InfoType></Head><Body><Earthquake>
  <OriginTime>2021-03-20T20:09:00+09:00</OriginTime>
  <Hypocenter><Area><Name>宮城県沖</Name><Coordinate>+38.4+141.6-40000/</Coordinate></Area></Hypocenter>
  <Magnitude>6.9</Magnitude></Earthquake></Body></Report>`;
const update = parseHypocenterUpdateReport(xml());
assert.deepEqual(update.coordinates, [141.6, 38.4]);
assert.equal(update.depth, 40);
assert.equal(update.magnitude, "M6.9");
assert.equal(parseHypocenterUpdateReport(xml({ status: "訓練" })), null);
assert.equal(parseHypocenterUpdateReport(xml({ eventId: "" })), null);
assert.equal(parseHypocenterUpdateReport(xml({ type: "取消" })).cancelled, true);
assert.equal(parseJmaXmlHypocenterReport(xml(), { xmlCode: "VXSE61" }).isHypocenterUpdate, true);
assert.equal(parseJmaXmlHypocenterReport(xml({ eventId: "" }), { xmlCode: "VXSE61" }).ignored, true);
assert.equal(parseJmaXmlHypocenterReport(xml({ status: "訓練" }), { xmlCode: "VXSE61" }).ignored, true);

// Scheduled archiving needs the same stored fields without expanding station data.
const detailedXml = xml().replace("</Body>", `<Intensity><Observation><MaxInt>5-</MaxInt>
  <IntensityStation><Code>123</Code><Name>観測点</Name><Int>5-</Int></IntensityStation>
  </Observation></Intensity><Text>津波の心配はありません。</Text></Body>`);
const fullReport = parseJmaXmlHypocenterReport(detailedXml, { xmlCode: "VXSE53" });
const archiveReport = parseJmaXmlHypocenterReport(detailedXml, { xmlCode: "VXSE53" }, { includeDetails: false });
const { maxIntensity, intensityStations, tsunamiText, ...storedFields } = fullReport;
assert.equal(maxIntensity, "5-");
assert.equal(intensityStations.length, 1);
assert.ok(tsunamiText);
assert.deepEqual(archiveReport, storedFields, "保存に使う項目は詳細解析を省いても同じ");

const base = { jmaEventId: id, eventId: id, source: "xml", hypocenterName: "宮城県沖",
  coordinates: [141.5, 38.3], depth: 50, magnitude: "M6.8", eventTimeRaw: "2021-03-20T11:10:00Z",
  reportTimeRaw: "2021-03-20T11:12:00Z", intensityStations: [{ name: "観測点" }], hypocenterUpdate: update };
const revised = applyHypocenterUpdates([base])[0];
assert.deepEqual(revised.coordinates, [141.6, 38.4]);
assert.equal(revised.intensityStations, base.intensityStations);
assert.equal(revised.magnitude, "M6.9");
assert.deepEqual(applyHypocenterUpdates([{ ...revised, hypocenterUpdate: { ...update, cancelled: true } }])[0].coordinates, base.coordinates);
assert.deepEqual(applyHypocenterUpdates([{ ...base, jmaEventId: "20210320201126" }])[0].coordinates, base.coordinates);
assert.deepEqual(applyHypocenterUpdates([{ ...base, reportTimeRaw: "2021-03-20T11:21:00Z" }])[0].coordinates, base.coordinates);
assert.equal(isSameEarthquake(base, { ...base, jmaEventId: "20210320201126" }), false);
assert.equal(isSameEarthquake(base, { ...base, jmaEventId: "", coordinates: [135, 35] }), false);
assert.equal(mergeRealtimeEarthquakes([base], [{ ...base, jmaEventId: "20210320201126" }]).length, 2);
assert.equal(mergeRealtimeEarthquakes([base], [revised]).length, 1);

const db = new DatabaseSync(":memory:");
for (const file of ["0004_jma_xml_hypocenters.sql", "0006_jma_hypocenter_updates.sql"]) {
  db.exec(readFileSync(new URL(`../workers/earthquake-realtime/migrations/${file}`, import.meta.url), "utf8"));
}
db.prepare(`INSERT INTO jma_xml_hypocenters
  (event_id, source_date, origin_time, report_time, latitude, longitude, depth_km, magnitude, place, xml_code, source_url, updated_at)
  VALUES (?, '2021-03-20', '2021-03-20T11:10:00.000Z', '2021-03-20T11:12:00.000Z', 38.3, 141.5, 50, 6.8, '宮城県沖', 'VXSE53', '', '')`).run(id);
db.prepare(`INSERT INTO jma_xml_hypocenter_updates
  (event_id, source_date, report_time, latitude, longitude, depth_km, magnitude, place, cancelled, source_url)
  VALUES (?, '2021-03-20', '2021-03-20T11:20:00.000Z', 38.4, 141.6, 40, 6.9, '宮城県沖', 0, '')`).run(id);
const adapter = { prepare(sql) { return { bind(...args) { return { async all() { return { results: db.prepare(sql).all(...args) }; } }; } }; } };
assert.equal((await readJmaXmlDay(adapter, "2021-03-20"))[0].latitude, 38.4);
db.prepare("UPDATE jma_xml_hypocenter_updates SET cancelled = 1").run();
assert.equal((await readJmaXmlDay(adapter, "2021-03-20"))[0].latitude, 38.3);
db.close();
