import type { MetadataRoute } from "next"
import { categories } from "@/lib/tools"

/**
 * Makes Toolbox installable: with this file (and the service worker in public/sw.js) Chrome, Edge
 * and Android offer "Install", and iPhones can "Add to Home Screen". The installed app opens in its
 * own window with no address bar. Long-pressing the icon (or right-clicking it) shows the six
 * categories as shortcuts.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Toolbox: free file tools",
    short_name: "Toolbox",
    description: "Merge, compress, convert and fix PDFs, videos, audio and photos for free. Most tools run on your device.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0a0b1a",
    theme_color: "#0a0b1a",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: categories.map((category) => ({
      name: category.name,
      url: `/category/${category.id}`,
      icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    })),
  }
}
