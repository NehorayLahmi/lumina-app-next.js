import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL } from "@/lib/config";
import { backendFetch, connectionErrorResponse, readJsonSafe, PRIVATE_NO_STORE } from "@/lib/backend";
import { sessionResponse } from "@/lib/session";

// POST /api/auth/google/register  { credential, firstName, lastName, phone, terms }
// יוצר נציג מחשבון Google ומחבר אותו מיד
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "גוף הבקשה אינו תקין" }, { status: 400 });
  }
  const { credential, firstName, lastName, phone, terms } = body ?? {};

  let backendRes: Response;
  try {
    backendRes = await backendFetch(`${BACKEND_URL}/api/auth/google/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential, firstName, lastName, phone, terms }),
    });
  } catch {
    return connectionErrorResponse();
  }

  const data = (await readJsonSafe(backendRes)) as { message?: string; token?: string; user?: unknown };
  if (!backendRes.ok) {
    return NextResponse.json(
      { message: data.message ?? "ההרשמה עם Google נכשלה" },
      { status: backendRes.status, headers: PRIVATE_NO_STORE }
    );
  }
  return sessionResponse(data, 201);
}
