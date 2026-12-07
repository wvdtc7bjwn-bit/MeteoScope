import { DOMParser } from "@xmldom/xmldom";
import { findWeatherChartEntries } from "./weatherChartFeed.js";

self.onmessage = ({ data: { xml, extendedHistory } }) => {
  try {
    // The long JMA Atom feed includes many reports besides weather charts.
    const parser = new DOMParser({
      errorHandler: { fatalError: (message) => { throw new Error(message); } }
    });
    const document = parser.parseFromString(xml, "application/xml");
    self.postMessage({ entries: findWeatherChartEntries(document, extendedHistory) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
