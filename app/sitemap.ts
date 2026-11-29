import type { MetadataRoute } from "next";
import { SITE_URL, BACKEND_URL } from "@/lib/config";

// sitemap הוא Route Handler סטטי כברירת מחדל ב-Next 16 — בלי הגדרה זו הוא נבנה פעם אחת
// בזמן ה-build ודפי נחיתה שפורסמו אחרי ה-deploy לא נכנסים אליו. מתעדכן פעם בשעה.
export const revalidate = 3600;

interface PageSlug {
  city: string;
  profession: string;
  updatedAt: string;
}

/** מקטע כתובת תקין: לא ריק, בלי "/" ובאותיות קטנות — כתובת עם אותיות גדולות מופנית ב-middleware ולא נמצאת */
function isValidSegment(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && !value.includes("/") && value === value.toLowerCase();
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // דפים ציבוריים קבועים. "/" (מפנה ל-login) ודפי ההתחברות/הרשמה לא נכללים.
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`,   changeFrequency: "yearly", priority: 0.3 },
  ];

  // דפי נחיתה שפורסמו (השרת מחזיר רק isDraft=false; דף שנמחק לא קיים ב-DB).
  // דף של נציג כבוי נשאר — השרת מפנה בו את הפניות למספר המנהל.
  const dynamicPages: MetadataRoute.Sitemap = [];
  try {
    const res = await fetch(`${BACKEND_URL}/api/public/landing-pages`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const pages: PageSlug[] = await res.json();
      const seen = new Set<string>();
      for (const p of Array.isArray(pages) ? pages : []) {
        if (!isValidSegment(p?.profession) || !isValidSegment(p?.city)) continue;
        const url = `${SITE_URL}/${encodeURIComponent(p.profession)}/${encodeURIComponent(p.city)}`;
        if (seen.has(url)) continue;
        seen.add(url);
        const updated = new Date(p.updatedAt);
        dynamicPages.push({
          url,
          ...(Number.isNaN(updated.getTime()) ? {} : { lastModified: updated }),
          changeFrequency: "weekly",
          priority: 0.9,
        });
      }
    }
  } catch {
    // השרת לא זמין — מוחזרים הדפים הקבועים בלבד
  }

  return [...dynamicPages, ...staticPages];
}
