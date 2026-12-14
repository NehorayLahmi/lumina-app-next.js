import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL } from "@/lib/config";
import { backendFetch, connectionErrorResponse, readJsonSafe, PRIVATE_NO_STORE } from "@/lib/backend";
import { sessionResponse } from "@/lib/session";

// POST /api/auth/google  { credential }
// משתמש קיים → עוגייה + user. משתמש חדש → { needsRegistration, profile } (בלי עוגייה).
export async function POST(req: NextRequest) {
  let body: { credential?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "גוף הבקשה אינו תקין" }, { status: 400 });
  }
  if (typeof body.credential !== "string" || !body.credential) {
    return NextResponse.json({ message: "חסר אסימון התחברות של Google" }, { status: 400 });
  }

  let backendRes: Response;
  try {
    backendRes = await backendFetch(`${BACKEND_URL}/api/auth/google`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: body.credential }),
    });
  } catch {
    return connectionErrorResponse();
  }

  const data = (await readJsonSafe(backendRes)) as {
    message?: string; token?: string; user?: unknown; needsRegistration?: boolean; profile?: unknown;
  };

  if (!backendRes.ok) {
    return NextResponse.json(
      { message: data.message ?? "ההתחברות עם Google נכשלה" },
      { status: backendRes.status, headers: PRIVATE_NO_STORE }
    );
  }
  if (data.needsRegistration) {
    return NextResponse.json({ needsRegistration: true, profile: data.profile }, { headers: PRIVATE_NO_STORE });
  }
  return sessionResponse(data);
}
