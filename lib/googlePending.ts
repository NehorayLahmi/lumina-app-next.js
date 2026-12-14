import type { GoogleProfile } from "@/context/AuthContext";

// מעבר מדף ההתחברות לדף ההרשמה כשחשבון Google עדיין לא רשום.
// נשמר ב-sessionStorage של הלשונית בלבד; ה-credential של Google בתוקף כשעה, והשרת מאמת אותו שוב בהרשמה.

const KEY = "google_pending_signup";

export type GooglePending = { credential: string; profile: GoogleProfile };

export function saveGooglePending(p: GooglePending): void {
  try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch { /* אחסון חסום — המשתמש ילחץ שוב על Google */ }
}

/** קורא ומוחק (שימוש חד-פעמי) */
export function takeGooglePending(): GooglePending | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as GooglePending;
    return typeof p?.credential === "string" && p.profile ? p : null;
  } catch {
    return null;
  }
}
