import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth";
import { BACKEND_URL as BACKEND } from "@/lib/config";
import { backendFetch, connectionErrorResponse, forwardBackendResponse } from "@/lib/backend";

export async function GET() {
  const user = await getAuthUser();
  if (!user?.proProfileId) {
    return NextResponse.json({ message: "לא מחובר" }, { status: 401 });
  }
  let res: Response;
  try {
    const token = (await cookies()).get("auth_token")?.value;
    res = await backendFetch(`${BACKEND}/api/pros/${user.proProfileId}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return connectionErrorResponse();
  }
  // הנציג נמחק / הטוקן נדחה ע"י השרת — מנקים את ה-Session.
  // שגיאת שרת זמנית (5xx) לא מנתקת את המשתמש — מועברת כמו שהיא.
  if (res.status === 401 || res.status === 403 || res.status === 404) {
    const response = NextResponse.json({ message: "המשתמש לא קיים במערכת" }, { status: 401 });
    response.cookies.delete("auth_token");
    return response;
  }
  return forwardBackendResponse(res);
}
