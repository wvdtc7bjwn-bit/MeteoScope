import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

let libraryPromise;

export function loadPdfJs() {
  if (!libraryPromise) {
    libraryPromise = import("pdfjs-dist").then((library) => {
      library.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      return library;
    }).catch((error) => {
      libraryPromise = undefined;
      throw error;
    });
  }
  return libraryPromise;
}
