import { NextRequest, NextResponse } from "next/server";
import { BACKEND_URL } from "@/lib/config";
import { backendFetch, connectionErrorResponse, forwardBackendResponse } from "@/lib/backend";

export async function POST(req: NextRequest) {
  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "גוף הבקשה אינו תקין" }, { status: 400 });
  }

  let backendRes: Response;
  try {
    backendRes = await backendFetch(`${BACKEND_URL}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return connectionErrorResponse();
  }

  return forwardBackendResponse(backendRes);
}
