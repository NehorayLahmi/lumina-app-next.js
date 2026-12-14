import { NextResponse } from "next/server";
import { PRIVATE_NO_STORE, SERVER_ERROR_MESSAGE } from "@/lib/backend";

/**
 * תשובת התחברות מוצלחת מהשרת → עוגיית auth_token + פרטי המשתמש ללקוח (בלי הטוקן עצמו).
 * משותף להתחברות בסיסמה ולהתחברות/הרשמה עם Google.
 */
export function sessionResponse(data: { token?: unknown; user?: unknown }, status = 200): NextResponse {
  // תשובת הצלחה בלי טוקן — לא שומרים עוגייה ריקה
  if (typeof data.token !== "string" || !data.token) {
    return NextResponse.json({ message: SERVER_ERROR_MESSAGE }, { status: 502, headers: PRIVATE_NO_STORE });
  }

  const response = NextResponse.json(
    { message: "התחברות בוצעה בהצלחה", user: data.user },
    { status, headers: PRIVATE_NO_STORE }
  );

  response.cookies.set("auth_token", data.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  });

  return response;
}
