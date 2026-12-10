import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";

const isDev = process.env.NODE_ENV !== "production";

/* Content-Security-Policy: only this site's own files may load.
   'unsafe-inline' is needed for Next.js's inline boot scripts and the page's inline styles;
   'unsafe-eval' is allowed in local development only. */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

/* The store (plain pages in /public).
   Before launch it lives in public/shoppreview and opens at /shoppreview.
   At launch the launch job moves it into public (home page as public/home.html);
   the next build then sends the main address to the store and old preview links to it. */
const inPublic = (p: string) => fs.existsSync(path.join(process.cwd(), "public", p));
const storeLive = inPublic("home.html");
const storePreview = !storeLive && inPublic("shoppreview/shop.html");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    if (storeLive) {
      return [
        { source: "/shoppreview", destination: "/", permanent: false },
        { source: "/shoppreview/index.html", destination: "/", permanent: false },
        { source: "/shoppreview/:path*", destination: "/:path*", permanent: false },
      ];
    }
    if (storePreview) return [{ source: "/shoppreview", destination: "/shoppreview/index.html", permanent: false }];
    return [];
  },
  async rewrites() {
    return {
      beforeFiles: storeLive ? [{ source: "/", destination: "/home.html" }] : [],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        source: "/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
