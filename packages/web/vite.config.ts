import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "three/webgpu": path.resolve(__dirname, "src/graph/webgpuStub.ts"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // PERF-2: the entry bundle shipped as ONE 937 KB file, so every deploy
        // (new hash) forced a full re-download + re-parse of React itself.
        // Split the framework into its own vendor chunk: it changes only when
        // React is upgraded, so returning users keep it cached (immutable
        // headers) across deploys and the browser can fetch/parse it in
        // parallel with the app chunk.
        manualChunks(id) {
          if (
            id.includes("/node_modules/react/") ||
            id.includes("/node_modules/react-dom/") ||
            id.includes("/node_modules/scheduler/")
          ) {
            return "react-vendor";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      // Forward API calls to the @brain/server backend during development.
      "/api": "http://localhost:3001",
    },
  },
});
