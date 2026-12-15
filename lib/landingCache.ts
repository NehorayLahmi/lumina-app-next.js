import { revalidateTag } from "next/cache";

// ─── Cache של דפי הנחיתה ─────────────────────────────────────────────────────
// דפי הנחיתה נשמרים כ-ISR (נבנים פעם אחת ומוגשים מה-Cache). כל שינוי שעובר דרך
// הפאנלים (עריכת דף, שיוך, טיוטה, השבתת נציג, שינוי טלפון וכו') מסמן את כולם כלא-עדכניים.

export const LANDING_TAG = "landing-pages";

/** ביטול מיידי של ה-Cache — הביקור הבא בונה את הדף מחדש עם הנתונים העדכניים */
export function invalidateLandingPages(): void {
  try {
    revalidateTag(LANDING_TAG, { expire: 0 });
  } catch (err) {
    // לא מכשילים את הפעולה עצמה בגלל Cache; הדף יתעדכן ממילא אחרי זמן ה-revalidate
    console.error("[landingCache] revalidate failed", err);
  }
}

/** אחרי פעולת שינוי מוצלחת (לא GET) */
export function invalidateAfterMutation(method: string | undefined, res: Response): void {
  if (res.ok && method && method.toUpperCase() !== "GET") invalidateLandingPages();
}
