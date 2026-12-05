import { version as mapLibreVersion } from "../../node_modules/maplibre-gl/package.json";
import mapLibreLicense from "../../node_modules/maplibre-gl/LICENSE.txt?raw";
import { version as pdfJsVersion } from "../../node_modules/pdfjs-dist/package.json";
import pdfJsLicense from "../../node_modules/pdfjs-dist/LICENSE?raw";
import { version as vectorTileVersion } from "../../node_modules/@mapbox/vector-tile/package.json";
import vectorTileLicense from "../../node_modules/@mapbox/vector-tile/LICENSE.txt?raw";
import { version as geoJsonVtVersion } from "../../node_modules/@maplibre/geojson-vt/package.json";
import geoJsonVtLicense from "../../node_modules/@maplibre/geojson-vt/LICENSE?raw";
import { version as vtPbfVersion } from "../../node_modules/@maplibre/vt-pbf/package.json";
import vtPbfLicense from "../../node_modules/@maplibre/vt-pbf/LICENSE?raw";
import { version as pbfVersion } from "../../node_modules/pbf/package.json";
import pbfLicense from "../../node_modules/pbf/LICENSE?raw";
import glisseLicense from "../../public/licenses/glisse.txt?raw";
import { escapeHtml } from "../utils/html.js";

const libraries = [
  ["MapLibre GL JS", mapLibreVersion, mapLibreLicense],
  ["PDF.js", pdfJsVersion, pdfJsLicense],
  ["@mapbox/vector-tile", vectorTileVersion, vectorTileLicense],
  ["@maplibre/geojson-vt", geoJsonVtVersion, geoJsonVtLicense],
  ["@maplibre/vt-pbf", vtPbfVersion, vtPbfLicense],
  ["pbf", pbfVersion, pbfLicense],
  ["Glisse", "91ea5e9", glisseLicense]
];

export function buildLicenseNotices() {
  return `
    ${libraries.map(([name, version, license]) => `
      <details>
        <summary>${escapeHtml(name)} <span class="meta">${escapeHtml(version)}</span></summary>
        <pre lang="en">${escapeHtml(license)}</pre>
      </details>`).join("")}
    <p>Noto Sans JP · <a href="https://github.com/google/fonts/blob/main/ofl/notosansjp/OFL.txt" target="_blank" rel="noopener noreferrer">SIL Open Font License 1.1</a></p>`;
}
