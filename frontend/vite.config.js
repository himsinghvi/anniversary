import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Single-port setup: during dev we proxy API + uploads to the FastAPI server
// on :8010. In production the built files are served by FastAPI itself.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      "/api": "http://127.0.0.1:8010",
      "/uploads": "http://127.0.0.1:8010",
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
