import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth";
import { BACKEND_URL as BACKEND } from "@/lib/config";
import { backendFetch, connectionErrorResponse, forwardBackendResponse } from "@/lib/backend";
import { invalidateAfterMutation } from "@/lib/landingCache";

export async function PATCH(req: NextRequest) {
  const user = await getAuthUser();
  if (!user?.proProfileId) {
    return NextResponse.json({ message: "לא מחובר" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "גוף הבקשה אינו תקין" }, { status: 400 });
  }
  let res: Response;
  try {
    const token = (await cookies()).get("auth_token")?.value;
    res = await backendFetch(`${BACKEND}/api/pros/${user.proProfileId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    return connectionErrorResponse();
  }
  // הפעלה/השבתה של נציג משנה את המספר שמוצג בדף הנחיתה שלו
  invalidateAfterMutation("PATCH", res);
  return forwardBackendResponse(res);
}
