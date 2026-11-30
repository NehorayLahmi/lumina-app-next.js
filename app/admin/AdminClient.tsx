"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { C } from "./_components/constants";
import { OverviewTab } from "./_components/OverviewTab";
import { ProsTab } from "./_components/ProsTab";
import { PagesTab } from "./_components/PagesTab";
import { TrafficTab } from "./_components/TrafficTab";
import type { Stats, Pro, LandingPage, Call, Lead, Tab } from "./_components/types";

const VALID_TABS: Tab[] = ["overview", "pros", "pages", "traffic"];

export default function AdminClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { expireSession } = useAuth();
  const initialTab = (searchParams.get("tab") ?? "overview") as Tab;
  const [tab, setTab]     = useState<Tab>(VALID_TABS.includes(initialTab) ? initialTab : "overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [pros, setPros]   = useState<Pro[]>([]);
  const [pages, setPages] = useState<LandingPage[]>([]);
  const [calls, setCalls] = useState<Call[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState("");
  const [partialError, setPartialError] = useState("");

  // Session פג (401) → מנקים את העוגייה ואת המשתמש ב-AuthContext, וחוזרים למסך ההתחברות.
  // ניקוי שניהם מונע הפניה חוזרת: לא מה-middleware (עוגייה) ולא מדף ההתחברות (משתמש ישן בזיכרון).
  const goToLogin = useCallback(async () => {
    await expireSession();
    router.push("/login?from=/admin");
    router.refresh();
  }, [router, expireSession]);

  const loadAll = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const responses = await Promise.all([
        fetch("/api/admin/stats"), fetch("/api/admin/pros"), fetch("/api/admin/landing-pages"),
        fetch("/api/admin/calls"), fetch("/api/admin/leads"),
      ]);
      if (responses.some(r => r.status === 401)) { await goToLogin(); return; }
      // כל בקשה מטופלת בנפרד: מה שהצליח מוצג, ומה שנכשל שומר את הנתונים הקודמים
      const [s, p, pg, c, l] = await Promise.all(responses.map(r => (r.ok ? r.json().catch(() => null) : null)));
      const okStats = s !== null && typeof s === "object" && !Array.isArray(s);
      if (okStats) setStats(s);
      if (Array.isArray(p))  setPros(p);
      if (Array.isArray(pg)) setPages(pg);
      if (Array.isArray(c))  setCalls(c);
      if (Array.isArray(l))  setLeads(l);
      const failed = [okStats, Array.isArray(p), Array.isArray(pg), Array.isArray(c), Array.isArray(l)].filter(ok => !ok).length;
      if (failed === 0) setPartialError("");
      else if (initial) {
        // כשל מלא בטעינה הראשונה → מסך שגיאה; כשל חלקי → הפאנל מוצג עם הודעה
        if (failed === responses.length) setError("שגיאה בטעינת הנתונים");
        else setPartialError("חלק מהנתונים לא נטענו — הנתונים המוצגים עשויים להיות חלקיים. הרענון הבא ינסה שוב.");
      }
    } catch { if (initial) setError("שגיאה בטעינת הנתונים"); }
    finally { if (initial) setLoading(false); }
  }, [goToLogin]);

  // רענון קל של הסטטיסטיקות בלבד (כולל "הכנסה כוללת") — כדי שאישור עסקה מטלגרם יופיע תוך שניות
  const loadStats = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/stats", { cache: "no-store" });
      if (r.status === 401) { await goToLogin(); return; }
      if (r.ok) setStats(await r.json());
    } catch { /* ננסה שוב בסבב הבא */ }
  }, [goToLogin]);

  useEffect(() => {
    loadAll(true);
    const interval = setInterval(() => loadAll(), 30_000);
    const statsInterval = setInterval(() => {
      if (document.visibilityState === "visible") loadStats();
    }, 10_000);
    const onVisible = () => { if (document.visibilityState === "visible") loadAll(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      clearInterval(statsInterval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadAll, loadStats]);

  const TABS: { key: Tab; icon: string; label: string }[] = [
    { key: "overview", icon: "dashboard", label: "סקירה" },
    { key: "pros",     icon: "group",     label: `נציגים (${pros.length})` },
    { key: "pages",    icon: "web",       label: `דפים (${pages.length})` },
    { key: "traffic",  icon: "analytics", label: "תנועה" },
  ];

  if (loading) return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
        <span className="material-symbols-outlined pro-shimmer" style={{ fontSize: 32, fontVariationSettings: "'FILL' 1" }}>diamond</span>
        <span style={{ color: C.onSurfVar, fontSize: 13 }}>טוען נתונים...</span>
      </div>
    </div>
  );
  if (error) return <div style={{ textAlign: "center", color: C.error, padding: 40 }}>{error}</div>;

  return (
    <div style={{ backgroundColor: C.bg, minHeight: "100vh", direction: "rtl" }}>
      {/* Tab bar */}
      <div className="pwa-tab-sticky" style={{ position: "sticky", top: 60, zIndex: 40, background: "rgba(21,23,28,0.85)", backdropFilter: "blur(16px)", borderBottom: `1px solid ${C.outlineVar}44`, padding: "8px 20px 0" }}>
        <div style={{ display: "flex", gap: 4, overflowX: "auto" }}>
          {TABS.map(({ key, icon, label }) => {
            const active = tab === key;
            return (
              <button key={key} onClick={() => setTab(key)} style={{
                display: "flex", alignItems: "center", gap: 6, padding: "8px 16px 10px",
                background: "none", border: "none", cursor: "pointer",
                color: active ? C.tertiary : C.onSurfVar, whiteSpace: "nowrap",
                borderBottom: `2px solid ${active ? C.tertiary : "transparent"}`,
                fontWeight: active ? 700 : 500, fontSize: 13, transition: "all 0.2s",
                filter: active ? `drop-shadow(0 0 6px ${C.tertiary})` : "none",
              }}>
                <span className="material-symbols-outlined" style={{ fontSize: 16, fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}>{icon}</span>
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div style={{ padding: "24px 20px 40px", maxWidth: 900, margin: "0 auto" }}>
        {partialError && (
          <p role="alert" style={{ color: C.error, background: `${C.error}14`, border: `1px solid ${C.error}44`, borderRadius: 12, padding: "10px 14px", fontSize: 13, margin: "0 0 16px" }}>
            {partialError}
          </p>
        )}
        {tab === "overview" && <OverviewTab stats={stats} leads={leads} calls={calls} />}
        {tab === "pros"     && <ProsTab pros={pros} onRefresh={loadAll} />}
        {tab === "pages"    && <PagesTab pages={pages} pros={pros} />}
        {tab === "traffic"  && <TrafficTab pros={pros} onJobChange={loadStats} />}
      </div>
    </div>
  );
}
