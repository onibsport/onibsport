import type { NextConfig } from "next";

/** A custom domain for the R2 photo bucket, if one is set. */
const r2Host = (() => {
  try {
    return process.env.NEXT_PUBLIC_R2_PUBLIC_URL ? new URL(process.env.NEXT_PUBLIC_R2_PUBLIC_URL).hostname : "";
  } catch {
    return "";
  }
})();

/** Our Vercel Blob store (older photo uploads). */
const BLOB_HOST = "eexfevqh1llzlmdx.public.blob.vercel-storage.com";

/** Security headers on every page. */
const SECURITY_HEADERS = [
  // Never show the site inside another site's frame (stops click-jacking, e.g. on the admin).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  // Browsers must trust the declared file type (no guessing a file is a script).
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  // Don't advertise the framework in every response.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // The admin is never cached by browsers or shared caches, and never indexed.
      {
        source: "/admin/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      // Only our own stores: a wildcard would let anyone run their images through our
      // optimizer (and our usage allowance). Older uploads: our Vercel Blob store.
      { protocol: "https", hostname: BLOB_HOST },
      // New uploads: our Cloudflare R2 bucket (NEXT_PUBLIC_R2_PUBLIC_URL).
      ...(r2Host ? [{ protocol: "https" as const, hostname: r2Host }] : []),
    ],
    // Keep each shrunk photo in Vercel's cache for a month instead of four hours. Uploaded photos
    // never change (every upload gets its own address), and each refresh re-downloads the original
    // from Vercel Blob, which counts against the store's monthly download allowance.
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
};

export default nextConfig;
