import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth";
import { BACKEND_URL as BACKEND } from "@/lib/config";
import { backendFetch, connectionErrorResponse, forwardBackendResponse } from "@/lib/backend";
import { invalidateAfterMutation } from "@/lib/landingCache";

// Proxy helper for authenticated PRO → backend calls.
// path is relative to /api/pros (e.g. "/:proId/landing-pages")
export async function proProxy(
  path: string,
  init?: RequestInit
): Promise<Response> {
  const user = await getAuthUser();
  if (!user?.proProfileId) {
    return NextResponse.json({ message: "לא מחובר" }, { status: 401 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;
  if (!token) {
    return NextResponse.json({ message: "לא מחובר" }, { status: 401 });
  }

  let res: Response;
  try {
    res = await backendFetch(`${BACKEND}/api/pros${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(init?.headers as Record<string, string> | undefined),
      },
      cache: "no-store",
    });
  } catch {
    return connectionErrorResponse();
  }
  // שינוי מוצלח עשוי להשפיע על דפי נחיתה (תוכן, טלפון, סטטוס נציג) → רענון ה-Cache שלהם
  invalidateAfterMutation(init?.method, res);
  return forwardBackendResponse(res);
}
