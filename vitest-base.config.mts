import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["src/testing/execucao.ts"],
    setupFiles: ["src/testing/pdfjs.ts"],
  },
});
