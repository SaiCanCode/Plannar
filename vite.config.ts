import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { readFileSync, writeFileSync } from "fs";

/**
 * Stamps the service worker's cache VERSION with the build timestamp, so every
 * deploy gets a fresh cache namespace and old caches are cleared on activate.
 */
function plannarPwaStamp(): Plugin {
  return {
    name: "plannar-pwa-stamp",
    apply: "build",
    closeBundle() {
      try {
        const file = path.resolve(__dirname, "dist", "sw.js");
        const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 12);
        const source = readFileSync(file, "utf8");
        writeFileSync(file, source.replace("__PLANNAR_BUILD__", stamp), "utf8");
      } catch {
        // Non-fatal: the SW still works with the placeholder version.
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), plannarPwaStamp()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    open: true,
    watch: {
      // Versioned APKs are copied into the repo root after a build; watching
      // them can crash the dev server with EBUSY while Gradle holds the file.
      ignored: ["**/*.apk"],
    },
  },
});
