import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

// robots.txt — סריקה מותרת לכל האתר (דפי נחיתה ודפים ציבוריים), חסומה לאזורים הפרטיים.
// החסימה מדויקת ("/pro$" + "/pro/") ולא קידומת "/pro", כדי לא לחסום בטעות
// דף נחיתה שהמקצוע שלו מתחיל באותן אותיות (למשל /programmer/tel-aviv).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin$", "/admin/", "/pro$", "/pro/", "/api$", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
