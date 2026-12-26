import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
// The Toolbox server the tools talk to (see src/lib/server.ts)
const api = new URL(process.env.NEXT_PUBLIC_TOOLBOX_API ?? "http://localhost:8000").origin;

// What the pages may load and talk to. Everything runs from this site, except the Toolbox server and
// Hugging Face, where the cut-out model (Remove Background, Passport Photo) downloads from once.
// 'wasm-unsafe-eval' lets the PDF, video and AI engines (WebAssembly) start; 'unsafe-inline' is needed
// for the small scripts Next.js and the theme switcher put in the page.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${isDev ? " 'unsafe-eval'" : ""}`,
  "worker-src 'self' blob:",
  `connect-src 'self' ${api} https://huggingface.co https://*.huggingface.co https://*.hf.co blob: data:${isDev ? " ws:" : ""}`,
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  // no other site can show Toolbox inside a frame and trick people into clicking (clickjacking)
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // other sites see only "toolbox", never the page (share links have their key in the address)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // the microphone and screen only for the recorders, on this site; nothing else
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), display-capture=(self), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // a share link page: never tell anyone else its address
      { source: "/s/:id", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
      // the service worker (installable app, offline pages): always check for a new version
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
    ];
  },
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
