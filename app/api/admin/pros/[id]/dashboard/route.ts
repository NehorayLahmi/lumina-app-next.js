import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getAuthUser } from "@/lib/auth";
import { BACKEND_URL as BACKEND } from "@/lib/config";
import { backendFetch, connectionErrorResponse, forwardBackendResponse } from "@/lib/backend";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getAuthUser();
  // לא מחובר / Session פג → 401; מחובר בלי הרשאת מנהל → 403
  if (!user) {
    return NextResponse.json({ message: "לא מחובר" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ message: "גישה נדחתה" }, { status: 403 });
  }
  let res: Response;
  try {
    const token = (await cookies()).get("auth_token")?.value;
    res = await backendFetch(`${BACKEND}/api/pros/${id}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return connectionErrorResponse();
  }
  return forwardBackendResponse(res);
}
