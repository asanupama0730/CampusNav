import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development, /api calls are forwarded to the Node backend.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": process.env.VITE_PROXY || "http://localhost:5000" } },
});
