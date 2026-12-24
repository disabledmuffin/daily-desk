import type { NextConfig } from "next";

// Daily Desk is built as plain static files (no server) so it can live on
// GitHub Pages. Set NEXT_PUBLIC_BASE_PATH (e.g. "/daily-desk") when the site
// is served from a sub-folder; leave it empty for local use or a custom domain.
// Note: static export doesn't support cacheComponents / partialPrefetching.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
