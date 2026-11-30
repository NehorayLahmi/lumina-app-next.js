import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL } from "@/lib/config";
import { backendFetch, connectionErrorResponse, readJsonSafe, SERVER_ERROR_MESSAGE } from "@/lib/backend";

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "גוף הבקשה אינו תקין" }, { status: 400 });
  }

  const { email, password } = body;
  if (!email || !password) {
    return NextResponse.json(
      { message: "שדות חסרים: email ו-password הם שדות חובה" },
      { status: 400 }
    );
  }

  let backendRes: Response;
  try {
    backendRes = await backendFetch(`${BACKEND_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ email, password }),
    });
  } catch {
    return connectionErrorResponse();
  }

  const data = (await readJsonSafe(backendRes)) as { message?: string; token?: string; user?: unknown };

  if (!backendRes.ok) {
    return NextResponse.json(
      { message: data.message ?? "פרטי הכניסה שגויים" },
      { status: backendRes.status }
    );
  }
  // תשובת הצלחה בלי טוקן — לא שומרים עוגייה ריקה
  if (typeof data.token !== "string" || !data.token) {
    return NextResponse.json({ message: SERVER_ERROR_MESSAGE }, { status: 502 });
  }

  const response = NextResponse.json({
    message: "התחברות בוצעה בהצלחה",
    user: data.user,
  });

  response.cookies.set("auth_token", data.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  });

  return response;
}
