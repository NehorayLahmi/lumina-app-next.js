import { NextResponse } from "next/server";
import { BACKEND_URL } from "@/lib/config";
import { PRIVATE_NO_STORE } from "@/lib/backend";

// ─── GET /api/health ─────────────────────────────────────────────────────────
// נקודת בדיקה ל-cron חיצוני (פינג כל ~10 דקות) דרך האתר:
// האתר → השרת (/health) → מסד הנתונים. פינג אחד שומר את כל השרשרת ערה.
// הכל תקין → 200 {status:"ok"}; השרת/מסד הנתונים לא תקינים → 503 {status:"error"}.

export const dynamic = "force-dynamic";
// שרת ב-Render שנרדם יכול לקחת עד ~50 שניות להתעורר — נותנים לו זמן במקום התראת שווא
export const maxDuration = 60;
const BACKEND_HEALTH_TIMEOUT_MS = 55_000;

export async function GET() {
  try {
    const res = await fetch(`${BACKEND_URL}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_HEALTH_TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => null)) as { status?: unknown } | null;
    if (res.ok && data?.status === "ok") {
      return NextResponse.json({ status: "ok" }, { headers: PRIVATE_NO_STORE });
    }
    console.error(`[health] backend unhealthy: HTTP ${res.status}`);
  } catch (err) {
    console.error(`[health] backend unreachable: ${(err as Error)?.name ?? "error"}`);
  }
  return NextResponse.json({ status: "error" }, { status: 503, headers: PRIVATE_NO_STORE });
}
