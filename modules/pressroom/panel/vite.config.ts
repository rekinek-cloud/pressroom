import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  root: import.meta.dirname,
  plugins: [tailwindcss()],
  resolve: { alias: { "@": path.join(import.meta.dirname, "src") } },
  build: { outDir: "dist", emptyOutDir: true },
});
