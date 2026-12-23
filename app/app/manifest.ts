import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ask Nine",
    short_name: "Ask Nine",
    description: "Preorder clothes from small shops. The shop gets the rest when buyers say it came.",
    start_url: "/me",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
