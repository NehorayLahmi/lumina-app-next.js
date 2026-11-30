// ─── יעד אחרי התחברות (?from=) ───────────────────────────────────────────────
// מתקבל רק נתיב פנימי באזור של התפקיד: מנהל → /admin או /admin/…, נציג → /pro או /pro/….
// כל השאר (כתובת חיצונית, "//", לוכסן הפוך, תווי בקרה, ‎..‎, אזור לא מורשה) → הדשבורד של התפקיד.

type Role = "ADMIN" | "PRO";

const DASHBOARD: Record<Role, string> = { ADMIN: "/admin", PRO: "/pro/dashboard" };
const AREA: Record<Role, string> = { ADMIN: "/admin", PRO: "/pro" };
const BASE = "http://internal.invalid";

export function safeRedirectPath(from: string | null | undefined, role: Role): string {
  const fallback = DASHBOARD[role] ?? "/login";
  if (typeof from !== "string" || from.length === 0 || from.length > 512) return fallback;

  // נתיב יחסי מקומי בלבד: "/" אחד בהתחלה, בלי "//", בלי "\" ובלי רווחים או תווי בקרה
  if (!from.startsWith("/") || from.startsWith("//") || /[\\\s\u0000-\u001F\u007F]/.test(from)) return fallback;

  let url: URL;
  try {
    url = new URL(from, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;

  // גם אחרי פענוח — בלי "//", "\" או מקטעי "." / ".."
  let decoded: string;
  try {
    decoded = decodeURIComponent(url.pathname);
  } catch {
    return fallback;
  }
  if (decoded.includes("//") || decoded.includes("\\") || /(^|\/)\.{1,2}(\/|$)/.test(decoded)) return fallback;

  // גבול נתיב תקין: "/admin" או "/admin/…" (ולא "/administrator")
  const area = AREA[role];
  if (url.pathname !== area && !url.pathname.startsWith(`${area}/`)) return fallback;

  return url.pathname + url.search + url.hash;
}
