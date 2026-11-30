import { NextResponse } from "next/server";

// ─── תקשורת Next → Backend ────────────────────────────────────────────────────
// עזרים משותפים לנתיבי ה-API של Next שקוראים לשרת (Express).
// לא משמשים להעלאות תמונות (Cloudinary) — שם אין Timeout מכאן.

/** Timeout לקריאה רגילה לשרת */
export const BACKEND_TIMEOUT_MS = 15_000;

export const CONNECTION_ERROR_MESSAGE = "שגיאת חיבור לשרת — נסה שוב מאוחר יותר";
export const SERVER_ERROR_MESSAGE = "שגיאת שרת — נסה שוב מאוחר יותר";

/**
 * fetch לשרת עם Timeout. זורק כשהשרת לא זמין או לא ענה בזמן — לטפל עם connectionErrorResponse().
 * ה-Timeout נאכף תמיד: אם הקורא העביר signal משלו, שניהם משולבים והראשון שמתבטל עוצר את הבקשה.
 */
export function backendFetch(url: string, init?: RequestInit): Promise<Response> {
  const timeout = AbortSignal.timeout(BACKEND_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return fetch(url, { ...init, signal });
}

/**
 * קריאת גוף התשובה כ-JSON בלי לזרוק.
 * תשובה ריקה / HTML / JSON שבור (למשל דף 502 של הפלטפורמה) → { message: הודעה גנרית }.
 * הסטטוס של התשובה לא משתנה — נשאר בידי הקורא (res.status).
 */
export async function readJsonSafe(res: Response): Promise<Record<string, unknown> | unknown[]> {
  let text = "";
  try {
    text = await res.text();
  } catch {
    return { message: SERVER_ERROR_MESSAGE };
  }
  if (!text.trim()) return { message: SERVER_ERROR_MESSAGE };
  try {
    const data: unknown = JSON.parse(text);
    if (data !== null && typeof data === "object") return data as Record<string, unknown> | unknown[];
  } catch {
    /* לא JSON */
  }
  return { message: SERVER_ERROR_MESSAGE };
}

/**
 * תשובות API פרטיות (נתוני משתמש) לא נשמרות בשום Cache — לא בדפדפן ולא בפרוקסי.
 * משמש את כל התשובות שעוברות דרך העזרים כאן; כולן JSON מנתיבי API, ואף אחת מהן אינה תוכן ציבורי שכדאי לשמור.
 */
export const PRIVATE_NO_STORE = { "Cache-Control": "private, no-store" } as const;

/** תשובה אחידה כשהשרת לא זמין / לא ענה בזמן */
export function connectionErrorResponse(): NextResponse {
  return NextResponse.json({ message: CONNECTION_ERROR_MESSAGE }, { status: 503, headers: PRIVATE_NO_STORE });
}

/** העברת תשובת השרת ללקוח כמו שהיא (אותו סטטוס), עם גוף JSON בטוח */
export async function forwardBackendResponse(res: Response): Promise<NextResponse> {
  return NextResponse.json(await readJsonSafe(res), { status: res.status, headers: PRIVATE_NO_STORE });
}
