import { BACKEND_URL } from "@/lib/config";
import { backendFetch, readJsonSafe, CONNECTION_ERROR_MESSAGE } from "@/lib/backend";

// ─── אימות עדכני מול השרת ─────────────────────────────────────────────────────
// לנתיבי Next שלא עוברים דרך ה-Backend (למשל העלאות ל-Cloudinary): ה-JWT לבדו לא מספיק,
// כי משתמש שנמחק או שתפקידו השתנה מחזיק טוקן תקף עד שיפוג. השרת (GET /api/auth/me, שעובר
// דרך authenticate) מאשר שהמשתמש קיים ושהתפקיד והפרופיל ב-DB תואמים לטוקן.
// התפקיד והפרופיל שמוחזרים כאן מגיעים מה-DB — לא מהלקוח.

export interface VerifiedUser {
  userId: string;
  role: "ADMIN" | "PRO";
  proProfileId: string | null;
}

export type VerifyResult =
  | { ok: true; user: VerifiedUser }
  | { ok: false; status: 401 | 503; message: string };

export async function verifyUserWithServer(token: string, expectedUserId: string): Promise<VerifyResult> {
  let res: Response;
  try {
    res = await backendFetch(`${BACKEND_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 503, message: CONNECTION_ERROR_MESSAGE };
  }

  // 401 = המשתמש לא קיים / ההרשאות השתנו / טוקן לא תקין. כל שגיאה אחרת (כשל DB, שרת לא זמין) = זמנית
  if (res.status === 401) return { ok: false, status: 401, message: "לא מחובר" };
  if (!res.ok) return { ok: false, status: 503, message: "השירות אינו זמין כרגע — נסה שוב בעוד רגע" };

  const data = (await readJsonSafe(res)) as { user?: { id?: unknown; role?: unknown; proProfile?: { id?: unknown } | null } };
  const u = data.user;
  if (!u || u.id !== expectedUserId || (u.role !== "ADMIN" && u.role !== "PRO")) {
    return { ok: false, status: 401, message: "לא מחובר" };
  }
  const proProfileId = typeof u.proProfile?.id === "string" ? u.proProfile.id : null;
  return { ok: true, user: { userId: u.id as string, role: u.role, proProfileId } };
}
