"use client"

import { useEffect } from "react"

/**
 * Registers public/sw.js, which makes Toolbox installable and lets opened pages work offline.
 * Only in production builds: in development a service worker would keep serving old files.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
        // installing and offline use are extras; the site works the same without them
      })
    }
    if (document.readyState === "complete") register()
    else window.addEventListener("load", register, { once: true })
    return () => window.removeEventListener("load", register)
  }, [])
  return null
}
