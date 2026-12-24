import type { MetadataRoute } from "next";

/** Everything's public except the parts only the app itself calls. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: ["/", "/api/preorders/*/photo"], disallow: "/api/" } };
}
