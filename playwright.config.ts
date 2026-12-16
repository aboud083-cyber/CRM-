import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: {
    baseURL: "http://127.0.0.1:5182",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    env: { VITE_SUPABASE_URL: "", VITE_SUPABASE_PUBLISHABLE_KEY: "" },
    command: "npm run dev -- --host 127.0.0.1 --port 5182 --strictPort --bypass-lock",
    url: "http://127.0.0.1:5182",
  },
});
