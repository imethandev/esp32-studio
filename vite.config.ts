import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { studioData } from "./server/studio-data.ts";
import { chatApi } from "./server/vite-plugin.ts";

export default defineConfig({
  plugins: [react(), tailwindcss(), chatApi(), studioData()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
