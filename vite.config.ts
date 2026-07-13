import path from "path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  return {
    server: {
      port: 3000,
      host: "0.0.0.0",
      allowedHosts: true,
    },
    preview: {
      port: 3000,
      host: "::",
      allowedHosts: true,
    },
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["icons/**/*.webp", "favicon.svg"],
        manifest: {
          name: "DEBT MINDER",
          short_name: "DEBT MINDER",
          description: "تطبيق ذكي لإدارة الديون الشخصية - Smart Personal Debt Management App",
          theme_color: "#0d9488",
          background_color: "#f8fafc",
          display: "standalone",
          orientation: "portrait-primary",
          lang: "ar",
          dir: "rtl",
          categories: ["finance", "productivity", "utilities"],
          icons: [
            { src: "icons/icon-48.webp", sizes: "48x48", type: "image/webp", purpose: "any maskable" },
            { src: "icons/icon-72.webp", sizes: "72x72", type: "image/webp", purpose: "any maskable" },
            { src: "icons/icon-96.webp", sizes: "96x96", type: "image/webp", purpose: "any maskable" },
            { src: "icons/icon-128.webp", sizes: "128x128", type: "image/webp", purpose: "any maskable" },
            { src: "icons/icon-192.webp", sizes: "192x192", type: "image/webp", purpose: "any maskable" },
            { src: "icons/icon-256.webp", sizes: "256x256", type: "image/webp", purpose: "any maskable" },
            { src: "icons/icon-512.webp", sizes: "512x512", type: "image/webp", purpose: "any maskable" },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,webp,svg}"],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              },
            },
            {
              urlPattern: /^https:\/\/cdn\.tailwindcss\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "tailwind-cache",
                expiration: { maxEntries: 5, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
            {
              urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "jsdelivr-cache",
                expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
            {
              urlPattern: /^https:\/\/aistudiocdn\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "aistudiocdn-cache",
                expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
            {
              urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
              handler: "NetworkFirst",
              options: {
                cacheName: "supabase-cache",
                expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 },
              },
            },
          ],
        },
      }),
    ],
    define: {
      "process.env.API_KEY": JSON.stringify(env.GEMINI_API_KEY),
      "process.env.GEMINI_API_KEY": JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
  };
});
