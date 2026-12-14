"use client";

import type React from "react";
import { useState } from "react";
import { CITIES, PROFESSIONS } from "@/lib/options";
import { countsInRange, labelsInRange, trendPath, presetRange, clampRange } from "@/lib/trendChart";
import { C } from "./constants";
import { labelOf, formatDate } from "./helpers";
import { StatusBadge } from "./StatusBadge";
import { JobStatusBadge } from "@/components/JobStatusBadge";
import type { ProData, ActivityItem, Call, Lead } from "./types";
import { Icon } from "@/components/icons/Icon";

const RANGE_PRESETS = [
  { label: "7 ימים", days: 7 },
  { label: "30 יום", days: 30 },
  { label: "90 יום", days: 90 },
];

const rangeInput: React.CSSProperties = {
  height: 28, borderRadius: 7, padding: "0 8px", fontSize: 11,
  background: "rgba(21,23,28,0.6)", border: `1px solid ${C.outlineVar}55`,
  color: C.onSurface, outline: "none", direction: "ltr", colorScheme: "dark",
  fontFamily: "inherit", boxSizing: "border-box",
};

interface Props {
  pro: ProData;
  monthlyLeads: number;
  monthlyCalls: number;
  billableLeads: number;
  billableCalls: number;
  monthlyTotal: number;
  activity: ActivityItem[];
  onSwitchActivity: () => void;
  editHref: string;
}

export function OverviewTab({ pro, monthlyLeads, monthlyCalls, billableLeads, billableCalls, monthlyTotal, activity, onSwitchActivity, editHref }: Props) {
  const [range, setRange] = useState(() => presetRange(7));
  const [rangeFrom, rangeTo] = clampRange(new Date(`${range.from}T00:00:00`), new Date(`${range.to}T00:00:00`));
  const activityTrend = trendPath(countsInRange([...pro.leads, ...pro.calls], rangeFrom, rangeTo), 400, 150, 10);
  const trendLabels = labelsInRange(rangeFrom, rangeTo);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Hero billing */}
      <section className="pro-glass pro-fade" style={{ borderRadius: 32, padding: "28px 24px", position: "relative", overflow: "hidden", animationDelay: "0.1s" }}>
        <div style={{ position: "absolute", top: -40, left: -40, width: 160, height: 160, background: "rgba(0,218,247,0.15)", filter: "blur(60px)", borderRadius: "50%" }} />
        <div style={{ position: "absolute", bottom: -40, right: -40, width: 160, height: 160, background: "rgba(255,172,232,0.15)", filter: "blur(60px)", borderRadius: "50%" }} />
        <p style={{ fontSize: 10, letterSpacing: "0.15em", textTransform: "uppercase" as const, color: C.onSurfVar, fontWeight: 700, marginBottom: 6 }}>
          סה&quot;כ לתשלום החודש
        </p>
        <h1 className="pro-shimmer" style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif", fontSize: 40, fontWeight: 700, lineHeight: 1, marginBottom: 8 }}>
          ₪{monthlyTotal.toLocaleString()}
        </h1>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Icon name="calculate" style={{ fontSize: 14, color: C.tertiary }} />
          <span style={{ color: C.tertiary, fontSize: 12, fontWeight: 700 }}>
            ({billableLeads} + {billableCalls}) × ₪{pro.pricePerLead} · רק עסקאות שנסגרו
          </span>
        </div>
      </section>

      {/* נרשם בעצמו — עיר ומקצוע עוד לא הוגדרו ע"י המנהל */}
      {(!pro.city || !pro.profession) ? (
      <section className="pro-glass pro-fade" role="status" style={{ borderRadius: 24, padding: "16px 20px", animationDelay: "0.15s", border: "1px solid rgba(255,184,0,0.3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <Icon name="schedule" style={{ color: "#ffb800", fontSize: 18 }} />
          <p style={{ fontSize: 13, fontWeight: 700, color: C.onSurface }}>החשבון ממתין להשלמת פרטים</p>
        </div>
        <p style={{ fontSize: 12, color: C.onSurfVar, lineHeight: 1.6 }}>
          מנהל המערכת יגדיר בקרוב את עיר הפעילות ותחום ההתמחות שלך. לאחר מכן יוקם האתר שלך ותתחיל לקבל לידים.
        </p>
      </section>
      ) : (
      <section className="pro-glass pro-fade" style={{ borderRadius: 24, padding: "16px 20px", animationDelay: "0.15s" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <Icon name="language" style={{ color: C.tertiary, fontSize: 18, fontVariationSettings: "'FILL' 1" }} />
          <p style={{ fontSize: 13, fontWeight: 700, color: C.onSurface }}>הנכס הדיגיטלי שלך</p>
        </div>
        <p style={{ fontSize: 12, color: C.onSurfVar, fontFamily: "monospace", background: "rgba(0,218,247,0.07)", borderRadius: 8, padding: "6px 10px", marginBottom: 12, letterSpacing: "0.02em" }}>
          /{pro.profession}/{pro.city}
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <a
            href={`/${pro.profession}/${pro.city}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ flex: 1, height: 38, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, background: `linear-gradient(135deg,rgba(0,218,247,0.12),rgba(0,218,247,0.06))`, border: `1px solid ${C.tertiary}44`, borderRadius: 10, color: C.tertiary, fontSize: 12, fontWeight: 700, textDecoration: "none" }}
          >
            <Icon name="open_in_new" style={{ fontSize: 14 }} />
            צפה באתר  ↗
          </a>
          <a
            href={editHref}
            style={{ flex: 1, height: 38, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, background: "rgba(222,185,244,0.1)", border: `1px solid ${C.primary}44`, borderRadius: 10, color: C.primary, fontSize: 12, fontWeight: 700, textDecoration: "none" }}
          >
            <Icon name="edit_square" style={{ fontSize: 14 }} />
            ערוך את האתר
          </a>
        </div>
      </section>
      )}

      {/* Stats grid */}
      <section className="pro-fade" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, animationDelay: "0.2s" }}>
        <div className="pro-glass" style={{ borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 120 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Icon name="description" style={{ color: C.primary, fontSize: 22 }} />
            <span style={{ background: "rgba(222,185,244,0.12)", color: C.primary, padding: "1px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700 }}>
              {monthlyLeads} החודש
            </span>
          </div>
          <div>
            <p style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif", fontSize: 26, fontWeight: 700, color: C.onSurface }}>{pro.leads.length}</p>
            <p style={{ fontSize: 12, color: C.onSurfVar }}>סה&quot;כ לידים</p>
          </div>
        </div>

        <div className="pro-glass" style={{ borderRadius: 20, padding: 16, display: "flex", flexDirection: "column", justifyContent: "space-between", minHeight: 120 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Icon name="call" style={{ color: C.tertiary, fontSize: 22 }} />
            <span style={{ background: "rgba(0,218,247,0.1)", color: C.tertiary, padding: "1px 8px", borderRadius: 999, fontSize: 10, fontWeight: 700 }}>
              {monthlyCalls} החודש
            </span>
          </div>
          <div>
            <p style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif", fontSize: 26, fontWeight: 700, color: C.onSurface }}>{pro.calls.length}</p>
            <p style={{ fontSize: 12, color: C.onSurfVar }}>סה&quot;כ שיחות</p>
          </div>
        </div>

        <div className="pro-glass" style={{ gridColumn: "1 / -1", borderRadius: 20, padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: "rgba(255,172,232,0.1)", border: "1px solid rgba(255,172,232,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name="engineering" style={{ color: C.secondary, fontSize: 22 }} />
            </div>
            <div>
              <p style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif", fontSize: 16, fontWeight: 700, color: C.onSurface }}>
                {pro.firstName} {pro.lastName}
              </p>
              <p style={{ fontSize: 11, color: C.onSurfVar }}>
                {labelOf(CITIES, pro.city)} · {labelOf(PROFESSIONS, pro.profession)}
              </p>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 3 }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: pro.isActive ? C.tertiary : C.onSurfVar }}>
              {pro.isActive ? "פעיל" : "לא פעיל"}
            </span>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: pro.isActive ? C.tertiary : C.outlineVar, boxShadow: pro.isActive ? `0 0 8px ${C.tertiary}` : "none" }} />
          </div>
        </div>
      </section>

      {/* Chart */}
      <section className="pro-glass pro-fade" style={{ borderRadius: 32, padding: "20px 20px 12px", animationDelay: "0.3s" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif", fontSize: 18, fontWeight: 700, color: C.onSurface }}>מגמות תנועה</h3>
          <span style={{ fontSize: 11, fontWeight: 700, color: C.tertiary }}>
            {countsInRange([...pro.leads, ...pro.calls], rangeFrom, rangeTo).reduce((a, b) => a + b, 0)} בטווח
          </span>
        </div>

        {/* Range controls */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          <div style={{ display: "flex", background: `${C.outlineVar}33`, borderRadius: 10, padding: 3, gap: 3 }}>
            {RANGE_PRESETS.map((p) => {
              const active = range.from === presetRange(p.days).from && range.to === presetRange(p.days).to;
              return (
                <button
                  key={p.days}
                  onClick={() => setRange(presetRange(p.days))}
                  style={{ height: 28, padding: "0 12px", borderRadius: 7, border: "none", cursor: "pointer", fontSize: 11, fontWeight: 700, background: active ? C.surfHighest : "transparent", color: active ? C.onSurface : C.onSurfVar, transition: "all 0.2s" }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <input type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} style={rangeInput} />
          <span style={{ color: C.onSurfVar, fontSize: 11, alignSelf: "center" }}>—</span>
          <input type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} style={rangeInput} />
        </div>

        <div style={{ height: 160, width: "100%", position: "relative" }}>
          <svg width="100%" height="100%" viewBox="0 0 400 150" style={{ overflow: "visible", direction: "ltr" }}>
            <defs>
              <linearGradient id="cg" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={C.tertiary} stopOpacity="0.3" />
                <stop offset="100%" stopColor={C.tertiary} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={activityTrend.area} fill="url(#cg)" />
            <path d={activityTrend.line} fill="none" stroke={C.tertiary} strokeWidth="2.5" strokeLinecap="round" />
            {activityTrend.points.length > 0 && (
              <circle
                cx={activityTrend.points[activityTrend.points.length - 1].x}
                cy={activityTrend.points[activityTrend.points.length - 1].y}
                r="4"
                fill={C.tertiary}
              />
            )}
          </svg>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4, direction: "ltr" }}>
            {trendLabels.map((d, i) => (
              <span key={i} style={{ fontSize: 9, fontWeight: 700, color: "rgba(205,195,206,0.4)" }}>{d}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Recent activity preview */}
      <section className="pro-fade" style={{ animationDelay: "0.4s" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ fontFamily: "var(--font-outfit), 'Outfit', sans-serif", fontSize: 18, fontWeight: 700, color: C.onSurface }}>פעילות אחרונה</h3>
          <button onClick={onSwitchActivity} style={{ background: "none", border: "none", color: C.tertiary, fontSize: 12, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}>
            הצג הכל
          </button>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {activity.slice(0, 5).map((item) => {
            const isCall = item.kind === "call";
            return (
              <div key={item.id} className="pro-glass" style={{ borderRadius: 16, padding: "12px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", borderRight: `3px solid ${isCall ? C.tertiary : C.secondary}` }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: "50%", background: isCall ? "rgba(0,218,247,0.1)" : "rgba(255,172,232,0.1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Icon name={isCall ? "call" : "description"} style={{ fontSize: 18, color: isCall ? C.tertiary : C.secondary }} />
                  </div>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: C.onSurface }}>
                      {isCall ? (item as Call).callerPhone : (item as Lead).clientName}
                    </p>
                    <p style={{ fontSize: 11, color: C.onSurfVar }}>{formatDate(item.createdAt)}</p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  <JobStatusBadge jobClosed={item.jobClosed} />
                  <StatusBadge status={item.status} />
                </div>
              </div>
            );
          })}
          {activity.length === 0 && (
            <p style={{ textAlign: "center", color: C.onSurfVar, fontSize: 13, padding: "24px 0" }}>אין פעילות עדיין</p>
          )}
        </div>
      </section>
    </div>
  );
}
