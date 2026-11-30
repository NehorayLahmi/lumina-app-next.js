"use client";

import type React from "react";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { CITIES, PROFESSIONS } from "@/lib/options";
import { C, adminInput, adminSelect, STATUS_LABELS } from "./constants";
import { labelOf, formatDate, formatDuration } from "./helpers";
import { Badge } from "./Badge";
import { DeleteConfirm } from "./DeleteConfirm";
import { JobStatusBadge, JobStatusToggle, type JobKind } from "@/components/JobStatusBadge";
import type { Call, Lead, Pro, TrafficSub, PaginatedResponse } from "./types";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 400;

export function TrafficTab({ pros, onJobChange }: { pros: Pro[]; onJobChange?: () => void }) {
  const [sub, setSub] = useState<TrafficSub>("calls");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filterPro, setFilterPro] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [items, setItems] = useState<(Call | Lead)[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const router = useRouter();
  const { expireSession } = useAuth();

  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // ─── בחירה מרובה ומחיקה בבת אחת ─────────────────────────────────────────────
  // הבחירה נשמרת במעבר בין עמודים, ומתאפסת כשמחליפים לשונית (שיחות/לידים) או סינון.
  // מצב בחירה — כבוי כברירת מחדל; כפתור "בחירה" פותח את תיבות הבחירה ואת "בחר הכל"
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  function toggleSelectMode() {
    setSelectMode(m => !m);
    setSelected(new Set());
  }
  const [bulkConfirm, setBulkConfirm] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkError, setBulkError] = useState("");

  useEffect(() => { setSelected(new Set()); }, [sub, search, filterPro, dateFrom, dateTo]);

  const pageIds = items.map(it => it.id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every(id => selected.has(id));
  const someOnPageSelected = pageIds.some(id => selected.has(id));
  const kindLabel = sub === "leads" ? "לידים" : "שיחות";

  function toggleOne(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAllOnPage() {
    setSelected(prev => {
      const next = new Set(prev);
      if (allOnPageSelected) pageIds.forEach(id => next.delete(id));
      else pageIds.forEach(id => next.add(id));
      return next;
    });
  }

  async function confirmBulkDelete() {
    setBulkBusy(true);
    setBulkError("");
    try {
      const res = await fetch(`/api/admin/${sub}/bulk-delete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selected) }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setBulkError(d.message ?? "שגיאה במחיקה");
        return;
      }
      const deletedAllOnPage = pageIds.every(id => selected.has(id));
      setSelected(new Set());
      setSelectMode(false);
      setBulkConfirm(false);
      setExpandedId(null);
      if (deletedAllOnPage && page > 1) setPage(p => p - 1);
      else setReloadKey(k => k + 1);
      onJobChange?.(); // ייתכן שנמחקו עסקאות סגורות — מרעננים את ההכנסה
    } catch {
      setBulkError("שגיאת חיבור לשרת");
    } finally {
      setBulkBusy(false);
    }
  }

  function setItemJob(id: string, jobClosed: boolean | null) {
    const jobClosedAt = jobClosed === null ? null : new Date().toISOString();
    setItems(prev => prev.map(it => it.id === id ? { ...it, jobClosed, jobClosedAt } : it));
    // JobStatusToggle מעדכן אופטימית לפני שהשרת סיים לשמור — לכן מרעננים את היתרה אחרי שנייה
    setTimeout(() => onJobChange?.(), 1000);
  }

  async function confirmDeleteLead() {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const res = await fetch(`/api/admin/leads/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setDeleteError(d.message ?? "שגיאה במחיקת הליד");
        return;
      }
      setDeleteTarget(null);
      setExpandedId(null);
      // אם נמחק הפריט האחרון בעמוד - חוזרים עמוד אחורה, אחרת טוענים מחדש
      if (items.length === 1 && page > 1) setPage(p => p - 1);
      else setReloadKey(k => k + 1);
    } catch {
      setDeleteError("שגיאת חיבור לשרת");
    } finally {
      setDeleteBusy(false);
    }
  }

  // מבטל הקלדה-לכל-תו: מחכה שהמשתמש יפסיק להקליד לפני שליחת החיפוש לשרת.
  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput); setPage(1); }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (search) params.set("search", search);
    if (filterPro) params.set("proId", filterPro);
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    setLoadError("");
    fetch(`/api/admin/${sub}?${params.toString()}`)
      .then(async r => {
        if (cancelled) return;
        // Session פג → מנקים את העוגייה ואת המשתמש ב-AuthContext, וחוזרים להתחברות
        if (r.status === 401) {
          await expireSession();
          router.push("/login?from=/admin");
          router.refresh();
          return;
        }
        const d: PaginatedResponse<Call | Lead> & { message?: string } = await r.json().catch(() => ({}));
        if (cancelled) return;
        // שגיאה בטעינה מוצגת כשגיאה — הרשימה שכבר מוצגת נשמרת (לא מתאפסת)
        if (!r.ok) {
          setLoadError(d.message ?? "שגיאה בטעינת הנתונים");
          return;
        }
        setItems(Array.isArray(d.items) ? d.items : []);
        setTotal(d.total ?? 0);
        setTotalPages(Math.max(1, d.totalPages ?? 1));
      })
      .catch(() => {
        if (!cancelled) setLoadError("שגיאת חיבור לשרת");
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [sub, page, search, filterPro, dateFrom, dateTo, reloadKey, router, expireSession]);

  function handleSubChange(s: TrafficSub) { setSub(s); setPage(1); setExpandedId(null); }

  function resetFilters() {
    setSearchInput(""); setSearch(""); setFilterPro(""); setDateFrom(""); setDateTo(""); setPage(1); setExpandedId(null);
  }

  const hasFilter = !!(search || filterPro || dateFrom || dateTo);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

      {/* Sub-tabs row */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", background: `${C.outlineVar}33`, borderRadius: 12, padding: 4, gap: 4 }}>
          {([["calls", "שיחות"], ["leads", "לידים"]] as [TrafficSub, string][]).map(([key, label]) => (
            <button key={key} onClick={() => handleSubChange(key)} style={{ height: 34, padding: "0 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 700, background: sub === key ? C.surfHigh : "transparent", color: sub === key ? C.onSurface : C.onSurfVar, transition: "all 0.2s" }}>
              {label}
            </button>
          ))}
        </div>
        {hasFilter && (
          <button onClick={resetFilters} style={{ height: 32, padding: "0 12px", borderRadius: 8, border: `1px solid ${C.error}55`, cursor: "pointer", fontSize: 12, color: C.error, background: `${C.error}11` }}>
            נקה סינון
          </button>
        )}
      </div>

      {/* Filter row */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: "2 1 150px", minWidth: 130 }}>
          <span className="material-symbols-outlined" style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", fontSize: 16, color: C.onSurfVar, pointerEvents: "none" }}>search</span>
          <input value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="חיפוש..." style={{ ...adminInput, paddingRight: "2.2rem", height: 38, borderRadius: 10 }} />
        </div>
        <select value={filterPro} onChange={e => { setFilterPro(e.target.value); setPage(1); }} style={{ ...adminSelect, flex: "2 1 150px", minWidth: 130, height: 38, borderRadius: 10 }}>
          <option value="">כל הנציגים</option>
          {pros.map(p => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}
        </select>
<div style={{ display: "flex", gap: 8, flex: "1 1 100%", minWidth: 0 }}>
  <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, minWidth: 0, overflow: "hidden" }}>
    <span style={{ fontSize: 10, fontWeight: 700, color: C.onSurfVar, letterSpacing: "0.05em" }}>מתאריך</span>
    <input
      type="date"
      value={dateFrom}
      onChange={e => { setDateFrom(e.target.value); setPage(1); }}
      style={{
        ...adminInput,
        width: "100%",
        minWidth: 0,
        height: 38,
        borderRadius: 10,
        cursor: "pointer",
        direction: "ltr",
        // תיקונים לאייפון:
        colorScheme: "dark",
        WebkitAppearance: "none",
        appearance: "none",
        padding: "0 10px",
        boxSizing: "border-box"
      }}
    />
  </label>
  <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1, minWidth: 0, overflow: "hidden" }}>
    <span style={{ fontSize: 10, fontWeight: 700, color: C.onSurfVar, letterSpacing: "0.05em" }}>עד תאריך</span>
    <input
      type="date"
      value={dateTo}
      onChange={e => { setDateTo(e.target.value); setPage(1); }}
      style={{
        ...adminInput,
        width: "100%",
        minWidth: 0,
        height: 38,
        borderRadius: 10,
        cursor: "pointer",
        direction: "ltr",
        // תיקונים לאייפון:
        colorScheme: "dark",
        WebkitAppearance: "none",
        appearance: "none",
        padding: "0 10px",
        boxSizing: "border-box"
      }}
    />
  </label>
</div>
      </div>

      {/* Results count + selection bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", minHeight: 32 }}>
        <button
          onClick={toggleSelectMode}
          aria-pressed={selectMode}
          style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 32, padding: "0 12px", borderRadius: 8, border: `1px solid ${selectMode ? C.tertiary : C.outlineVar}`, background: selectMode ? `${C.tertiary}18` : "transparent", color: selectMode ? C.tertiary : C.onSurfVar, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{selectMode ? "close" : "checklist"}</span>
          {selectMode ? "סיום בחירה" : "בחירה"}
        </button>
        {selectMode && items.length > 0 && (
          <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: C.onSurfVar, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={allOnPageSelected}
              ref={el => { if (el) el.indeterminate = !allOnPageSelected && someOnPageSelected; }}
              onChange={toggleAllOnPage}
              aria-label="בחר הכל בעמוד"
              style={checkboxStyle}
            />
            בחר הכל בעמוד
          </label>
        )}
        <p style={{ fontSize: 12, color: C.onSurfVar, margin: 0 }}>{total.toLocaleString()} תוצאות</p>
        {selectMode && selected.size > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginRight: "auto", flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: C.onSurface }}>נבחרו {selected.size}</span>
            <button
              onClick={() => { setBulkError(""); setBulkConfirm(true); }}
              style={{ display: "inline-flex", alignItems: "center", gap: 4, height: 32, padding: "0 12px", borderRadius: 8, border: `1px solid ${C.error}55`, background: `${C.error}11`, color: C.error, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>
              מחק נבחרים ({selected.size})
            </button>
            <button
              onClick={() => setSelected(new Set())}
              style={{ height: 32, padding: "0 12px", borderRadius: 8, border: `1px solid ${C.outlineVar}`, background: "transparent", color: C.onSurfVar, fontSize: 12, cursor: "pointer" }}
            >
              נקה בחירה
            </button>
          </div>
        )}
      </div>

      {/* Items */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, opacity: loading ? 0.5 : 1, transition: "opacity 0.15s" }}>
        {/* שגיאת טעינה — מעל הרשימה הקיימת, שנשארת מוצגת */}
        {!loading && loadError && (
          <p role="alert" style={{ textAlign: "center", color: C.error, padding: items.length ? "4px 0 8px" : "32px 0", margin: 0 }}>{loadError}</p>
        )}
        {sub === "calls" && (items as Call[]).map(c => {
          const open = expandedId === c.id;
          const isWa = c.type === "WHATSAPP";
          const accentColor = isWa ? "#25D366" : C.tertiary;
          return (
            <div key={c.id} style={{ borderRadius: 14, overflow: "hidden", border: `1px solid ${open ? accentColor + "66" : C.outlineVar + "33"}`, transition: "border-color 0.2s" }}>
              <div className="pro-glass" onClick={() => setExpandedId(open ? null : c.id)} style={{ padding: "10px 16px", cursor: "pointer", borderRight: `3px solid ${accentColor}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {selectMode && <RowCheckbox checked={selected.has(c.id)} onToggle={() => toggleOne(c.id)} label={`בחירת שיחה ${isWa ? c.destinationPhone : (c.callerPhone || "")}`} />}
                  {isWa
                    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="#25D366" style={{ flexShrink: 0 }} aria-label="WhatsApp"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                    : <span className="material-symbols-outlined" style={{ fontSize: 16, color: C.tertiary }}>call</span>
                  }
                  <div>
                    <p style={{ fontSize: 14, fontWeight: 600, color: C.onSurface, fontFamily: "monospace", margin: 0 }}>{isWa ? c.destinationPhone : (c.callerPhone || "—")}</p>
                    <p style={{ fontSize: 11, color: C.onSurfVar, margin: 0 }}>{formatDate(c.createdAt)}{!isWa && ` · ${formatDuration(c.duration)}`}</p>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 3 }}>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <JobStatusBadge jobClosed={c.jobClosed} />
                      <Badge status={c.status} />
                    </div>
                    <p style={{ fontSize: 11, color: c.pro ? C.primary : C.onSurfVar, margin: 0 }}>
                      {c.pro ? `${c.pro.firstName} ${c.pro.lastName}` : "—"}
                    </p>
                  </div>
                  <span className="material-symbols-outlined" style={{ fontSize: 16, color: C.onSurfVar, transition: "transform 0.2s", transform: open ? "rotate(180deg)" : "none" }}>expand_more</span>
                </div>
              </div>
              {open && (
                <div style={{ padding: "12px 16px", background: `${C.surfHigh}99`, borderTop: `1px solid ${C.outlineVar}44`, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 20px" }}>
                  <Detail label="סוג" value={isWa ? "💬 WhatsApp" : "📞 שיחה"} />
                  {!isWa && <Detail label="מתקשר" value={c.callerPhone || "שיחה נכנסת"} />}
                  <Detail label="יעד" value={c.destinationPhone || "—"} />
                  <Detail label="סטטוס" value={STATUS_LABELS[c.status] ?? c.status} />
                  {/* {!isWa && <Detail label="משך" value={formatDuration(c.duration)} />} */}
                  <Detail label="תאריך" value={formatDate(c.createdAt)} />
                  {/* <Detail label="מזהה" value={c.id} mono /> */}
                  {c.pro && <>
                    <Detail label="נציג" value={`${c.pro.firstName} ${c.pro.lastName}`} />
                    <Detail label="טלפון נציג" value={c.pro.phone} />
                    <Detail label="עיר" value={labelOf(CITIES, c.pro.city)} />
                    <Detail label="מקצוע" value={labelOf(PROFESSIONS, c.pro.profession)} />
                  </>}
                  {/* {c.recordingUrl && <Detail label="הקלטה" value={c.recordingUrl} />} */}
                  {c.jobClosedAt && <Detail label="עסקה עודכנה בתאריך" value={formatDate(c.jobClosedAt)} />}
                  <JobRow kind="call" id={c.id} jobClosed={c.jobClosed} onChange={setItemJob} />
                </div>
              )}
            </div>
          );
        })}

        {sub === "leads" && (items as Lead[]).map(l => {
          const open = expandedId === l.id;
          return (
            <div key={l.id} style={{ borderRadius: 14, overflow: "hidden", border: `1px solid ${open ? C.secondary + "66" : C.outlineVar + "33"}`, transition: "border-color 0.2s" }}>
              <div className="pro-glass" onClick={() => setExpandedId(open ? null : l.id)} style={{ padding: "10px 16px", cursor: "pointer", borderRight: `3px solid ${C.secondary}`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {selectMode && <RowCheckbox checked={selected.has(l.id)} onToggle={() => toggleOne(l.id)} label={`בחירת ליד ${l.clientName}`} />}
                  <div>
                    <p style={{ fontSize: 14, fontWeight: 600, color: C.onSurface, margin: 0 }}>{l.clientName}</p>
                    <p style={{ fontSize: 11, color: C.onSurfVar, margin: 0 }}>{l.clientPhone} · {labelOf(CITIES, l.city)} / {labelOf(PROFESSIONS, l.profession)}</p>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 3 }}>
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <JobStatusBadge jobClosed={l.jobClosed} />
                      <Badge status={l.status} />
                    </div>
                    <p style={{ fontSize: 11, color: l.pro ? C.primary : C.onSurfVar, margin: 0 }}>
                      {l.pro ? `${l.pro.firstName} ${l.pro.lastName}` : "—"}
                    </p>
                  </div>
                  <span className="material-symbols-outlined" style={{ fontSize: 16, color: C.onSurfVar, transition: "transform 0.2s", transform: open ? "rotate(180deg)" : "none" }}>expand_more</span>
                </div>
              </div>
              {open && (
                <div style={{ padding: "12px 16px", background: `${C.surfHigh}99`, borderTop: `1px solid ${C.outlineVar}44`, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 20px" }}>
                  <Detail label="שם לקוח" value={l.clientName} />
                  <Detail label="טלפון" value={l.clientPhone} />
                  <Detail label="עיר" value={labelOf(CITIES, l.city)} />
                  <Detail label="מקצוע" value={labelOf(PROFESSIONS, l.profession)} />
                  <Detail label="סטטוס" value={STATUS_LABELS[l.status] ?? l.status} />
                  {l.jobClosedAt && <Detail label="עסקה עודכנה בתאריך" value={formatDate(l.jobClosedAt)} />}
                  <JobRow kind="lead" id={l.id} jobClosed={l.jobClosed} onChange={setItemJob} />
                  <Detail label="תאריך" value={formatDate(l.createdAt)} />
                  {/* <Detail label="מזהה" value={l.id} mono /> */}
                  {l.pro && <>
                    <Detail label="נציג" value={`${l.pro.firstName} ${l.pro.lastName}`} />
                    <Detail label="טלפון נציג" value={l.pro.phone} />
                    <Detail label="עיר נציג" value={labelOf(CITIES, l.pro.city)} />
                    <Detail label="מקצוע נציג" value={labelOf(PROFESSIONS, l.pro.profession)} />
                  </>}
                  <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end" }}>
                    <button
                      onClick={() => { setDeleteError(""); setDeleteTarget(l); }}
                      style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 32, padding: "0 14px", borderRadius: 8, border: `1px solid ${C.error}55`, background: `${C.error}11`, color: C.error, fontSize: 12, fontWeight: 700, cursor: "pointer" }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 16 }}>delete</span>
                      מחק ליד
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {!loading && !loadError && items.length === 0 && (
          <p style={{ textAlign: "center", color: C.onSurfVar, padding: "32px 0" }}>לא נמצאו רשומות</p>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, paddingTop: 4 }}>
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} style={pagerStyle(page === 1)}>הקודם</button>
          <span style={{ fontSize: 13, color: C.onSurfVar }}>{page} / {totalPages}</span>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} style={pagerStyle(page === totalPages)}>הבא</button>
        </div>
      )}

      {deleteTarget && (
        <DeleteConfirm
          title="מחיקת ליד"
          name={`${deleteTarget.clientName} (${deleteTarget.clientPhone})`}
          onConfirm={confirmDeleteLead}
          onCancel={() => setDeleteTarget(null)}
          busy={deleteBusy}
          errorMsg={deleteError}
        />
      )}

      {bulkConfirm && (
        <DeleteConfirm
          title={`מחיקת ${selected.size} ${kindLabel}`}
          name={`${selected.size} ${kindLabel} שנבחרו`}
          onConfirm={confirmBulkDelete}
          onCancel={() => setBulkConfirm(false)}
          busy={bulkBusy}
          errorMsg={bulkError}
        />
      )}
    </div>
  );
}

const checkboxStyle: React.CSSProperties = {
  width: 18, height: 18, cursor: "pointer", accentColor: C.tertiary, flexShrink: 0, margin: 0,
};

/** תיבת בחירה בשורה — לא פותחת/סוגרת את השורה כשלוחצים עליה */
function RowCheckbox({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      onChange={onToggle}
      onClick={e => e.stopPropagation()}
      aria-label={label}
      style={checkboxStyle}
    />
  );
}

function JobRow({ kind, id, jobClosed, onChange }: {
  kind: JobKind; id: string; jobClosed: boolean | null;
  onChange: (id: string, jobClosed: boolean | null) => void;
}) {
  return (
    <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", paddingTop: 8, borderTop: `1px solid ${C.outlineVar}44` }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: C.onSurfVar }}>נסגרה עסקה?</span>
      <JobStatusToggle kind={kind} id={id} jobClosed={jobClosed} apiBase="/api/admin/job-status" onChange={v => onChange(id, v)} />
    </div>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <span style={{ fontSize: 10, color: C.onSurfVar, display: "block", marginBottom: 2 }}>{label}</span>
      <span style={{ fontSize: 13, color: C.onSurface, fontFamily: mono ? "monospace" : "inherit", wordBreak: "break-all" }}>{value}</span>
    </div>
  );
}

function pagerStyle(disabled: boolean): React.CSSProperties {
  return {
    height: 32, padding: "0 16px", borderRadius: 8, border: `1px solid ${C.outlineVar}`,
    cursor: disabled ? "default" : "pointer", fontSize: 12, fontWeight: 600,
    color: disabled ? C.onSurfVar : C.onSurface,
    background: disabled ? "transparent" : C.surfHigh,
    opacity: disabled ? 0.4 : 1,
    transition: "opacity 0.2s",
  };
}
