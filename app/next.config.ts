import type { NextConfig } from "next";

export default {
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Nobody can put the site inside theirs and trick someone into pressing a button on it.
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
} satisfies NextConfig;
