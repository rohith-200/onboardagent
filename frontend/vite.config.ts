import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";


export default defineConfig({
    plugins: [react()],            // keep your existing plugins line
    server: {
      host: true,
      allowedHosts: [".trycloudflare.com"],
      proxy: { "/api": "http://localhost:8000" },
    },
  });
