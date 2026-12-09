// No Node não há Web Worker: o pdfjs roda o worker na mesma thread, achando-o em globalThis.pdfjsWorker.
// A versão legacy porque a moderna usa Uint8Array.toHex, que o Node ainda não tem.
// @ts-expect-error o worker do pdfjs não publica tipos
const worker: unknown = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
Object.assign(globalThis, { pdfjsWorker: worker });
