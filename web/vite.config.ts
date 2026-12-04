import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: './' permette il deploy statico ovunque (es. sottocartella GitHub Pages, Cloudflare Pages, Netlify)
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 2000,
  },
});
