import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/me", "/account", "/login", "/register", "/reset-password", "/forgot-password", "/verify-email", "/api/"],
      },
    ],
  };
}
