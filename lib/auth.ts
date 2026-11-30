import { jwtVerify } from "jose";
import { cookies } from "next/headers";
import { getJwtSecretKey } from "@/lib/jwtSecret";

export interface AuthUser {
  userId: string;
  email: string;
  role: "ADMIN" | "PRO";
  proProfileId: string | null;
}

/**
 * המשתמש המחובר לפי העוגייה, או null אם אין עוגייה / הטוקן לא תקין.
 * אם JWT_SECRET חסר — זורק MissingJwtSecretError (fail closed: שגיאת שרת, לא "לא מחובר").
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) return null;

  const key = getJwtSecretKey(); // מחוץ ל-try: secret חסר הוא תקלת הגדרות, לא טוקן לא תקין
  try {
    const { payload } = await jwtVerify(token, key);
    return {
      userId: payload.userId as string,
      email: payload.email as string,
      role: payload.role as "ADMIN" | "PRO",
      proProfileId: (payload.proProfileId as string) ?? null,
    };
  } catch {
    return null;
  }
}
