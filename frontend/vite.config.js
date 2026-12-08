import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, Vite serves the page and forwards /api to the Flask app.
// API_PORT lets two people run the backend on different ports; it defaults to 8000.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": `http://127.0.0.1:${process.env.API_PORT || 8000}`,
    },
  },
});
