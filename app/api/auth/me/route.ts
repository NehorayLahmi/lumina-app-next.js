import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { getJwtSecretKey } from "@/lib/jwtSecret";
import { PRIVATE_NO_STORE } from "@/lib/backend";

export async function GET(req: NextRequest) {
  const token = req.cookies.get("auth_token")?.value;

  if (!token) {
    return NextResponse.json({ message: "לא מחובר" }, { status: 401, headers: PRIVATE_NO_STORE });
  }

  // secret חסר → שגיאת שרת (fail closed). נבדק בזמן ריצה ולא בטעינת המודול, כדי לא להכשיל build
  let key: Uint8Array;
  try {
    key = getJwtSecretKey();
  } catch {
    console.error("[auth/me] JWT_SECRET is not configured — denying access");
    return NextResponse.json({ message: "שגיאת שרת" }, { status: 500, headers: PRIVATE_NO_STORE });
  }

  try {
    const { payload } = await jwtVerify(token, key);
    return NextResponse.json(
      {
        userId: payload.userId as string,
        email: payload.email as string,
        role: payload.role as string,
        proProfileId: (payload.proProfileId as string) ?? null,
      },
      { headers: PRIVATE_NO_STORE }
    );
  } catch {
    return NextResponse.json(
      { message: "טוקן לא תקין או פג תוקף" },
      { status: 401, headers: PRIVATE_NO_STORE }
    );
  }
}
