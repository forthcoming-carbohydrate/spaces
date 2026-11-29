import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";

// The simulator owns long-lived WebGL, physics and socket state that hot
// module replacement would duplicate, so edits under sim/ reload the page.
const simFullReload: Plugin = {
  name: "sim-full-reload",
  hotUpdate({ file }) {
    if (file.includes("/sim/")) {
      this.environment.hot.send({ type: "full-reload" });
      return [];
    }
    return undefined;
  },
};

export default defineConfig({
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    simFullReload,
  ],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  build: {
    rollupOptions: {
      // Two pages, one build: the Spaces app and the hardware simulator.
      input: {
        app: path.resolve(import.meta.dirname, "index.html"),
        sim: path.resolve(import.meta.dirname, "sim/index.html"),
      },
    },
  },
  server: {
    port: Number(process.env.VITE_PORT ?? 5173),
    proxy: {
      "/api": {
        target: `http://localhost:${process.env.PORT ?? 3000}`,
        ws: true,
      },
    },
  },
});
