"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isValidEmail, isValidPhone, isValidName, isValidPassword, PHONE_ERROR } from "@/lib/validate";
import { Icon } from "@/components/icons/Icon";
import { useAuth } from "@/context/AuthContext";
import { safeRedirectPath } from "@/lib/safeRedirect";
import { GoogleSignInButton, OrDivider, GOOGLE_CLIENT_ID } from "@/components/GoogleSignInButton";
import { takeGooglePending, type GooglePending } from "@/lib/googlePending";

const C = {
  bg:           "#15171c",
  primary:      "#d7baff",
  secondary:    "#e0b6ff",
  tertiary:     "#5bd5fc",
  onSurface:    "#e7dff5",
  onSurfaceVar: "#ccc3d3",
  outline:      "#968e9c",
  outlineVar:   "#2e3139",
  onPrimary:    "#0f1115",
  surfaceLow:   "#0f1115",
};

// ── Reusable field wrapper ────────────────────────────────────────────────────
function Field({
  label, icon, children, colSpan2 = false, fieldId,
}: {
  label: string; icon: string; children: React.ReactNode; colSpan2?: boolean; fieldId?: string;
}) {
  return (
    <div className={`flex flex-col${colSpan2 ? " md:col-span-2" : ""}`} style={{ gap: 8 }}>
      <label htmlFor={fieldId} style={{
        fontFamily: "var(--font-outfit), 'Outfit', sans-serif",
        fontSize: 14, fontWeight: 600, letterSpacing: "0.05em",
        color: C.primary, paddingRight: 8,
      }}>
        {label}
      </label>
      <div className="relative group" style={{ transition: "transform 0.15s" }}
           onFocus={(e) => (e.currentTarget.style.transform = "scale(1.01)")}
           onBlur={(e)  => (e.currentTarget.style.transform = "scale(1)")}>
        <Icon name={icon}
          style={{
            position: "absolute", right: 16, top: "50%",
            transform: "translateY(-50%)",
            color: C.outline, fontSize: 22,
            pointerEvents: "none", transition: "color 0.2s",
            zIndex: 1,
          }} />
        {children}
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const { loginWithGoogle, registerWithGoogle } = useAuth();

  const [firstName,  setFirstName]  = useState("");
  const [lastName,   setLastName]   = useState("");
  const [email,      setEmail]      = useState("");
  const [phone,      setPhone]      = useState("");
  const [password,   setPassword]   = useState("");
  const [confirm,    setConfirm]    = useState("");
  const [showPass,   setShowPass]   = useState(false);
  const [showConf,   setShowConf]   = useState(false);
  const [terms,      setTerms]      = useState(false);
  const [error,      setError]      = useState("");
  const [submitting, setSubmitting] = useState(false);
  // הרשמה עם Google: האימייל מגיע מ-Google, אין סיסמה — משלימים שם וטלפון בלבד
  const [google,     setGoogle]     = useState<GooglePending | null>(null);

  function startGoogleSignup(p: GooglePending) {
    setGoogle(p);
    setEmail(p.profile.email);
    if (p.profile.firstName) setFirstName(p.profile.firstName);
    if (p.profile.lastName)  setLastName(p.profile.lastName);
    setError("");
  }

  function cancelGoogleSignup() {
    setGoogle(null);
    setEmail("");
    setError("");
  }

  // הגעה מדף ההתחברות אחרי Google עם חשבון שעדיין לא רשום
  // (נקרא אחרי ה-hydration — sessionStorage לא קיים בשרת; ה-cleanup מונע קריאה כפולה ב-StrictMode)
  useEffect(() => {
    const t = setTimeout(() => {
      const pending = takeGooglePending();
      if (pending) startGoogleSignup(pending);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  async function handleGoogle(credential: string) {
    setError("");
    setSubmitting(true);
    const result = await loginWithGoogle(credential);
    setSubmitting(false);

    if (result.error) { setError(result.error); return; }
    if (result.needsRegistration) { startGoogleSignup({ credential, profile: result.profile }); return; }
    // החשבון כבר רשום → פשוט מחוברים
    if (result.user) router.push(safeRedirectPath(null, result.user.role));
  }

  const orb1Ref = useRef<HTMLDivElement>(null);
  const orb2Ref = useRef<HTMLDivElement>(null);

  // Orb parallax
  useEffect(() => {
    function onMove(e: MouseEvent) {
      const x = e.clientX / window.innerWidth;
      const y = e.clientY / window.innerHeight;
      if (orb1Ref.current) orb1Ref.current.style.transform = `translate(${x * 20}px, ${y * 20}px)`;
      if (orb2Ref.current) orb2Ref.current.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
    }
    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!isValidName(firstName.trim())) {
      setError("שם פרטי לא תקין — יש להזין שם בעברית או באנגלית (2–50 תווים)");
      return;
    }
    if (!isValidName(lastName.trim())) {
      setError("שם משפחה לא תקין — יש להזין שם בעברית או באנגלית (2–50 תווים)");
      return;
    }
    if (!google && !isValidEmail(email.trim())) {
      setError("כתובת אימייל לא תקינה");
      return;
    }
    if (!isValidPhone(phone.trim())) {
      setError(PHONE_ERROR);
      return;
    }
    if (google) {
      if (!terms) {
        setError("יש לאשר את תנאי השימוש");
        return;
      }
      setSubmitting(true);
      const result = await registerWithGoogle({
        credential: google.credential, firstName: firstName.trim(), lastName: lastName.trim(), phone: phone.trim(), terms,
      });
      setSubmitting(false);
      if (result.error) { setError(result.error); return; }
      if (result.user) router.push(safeRedirectPath(null, result.user.role));
      return;
    }
    if (!isValidPassword(password)) {
      setError("הסיסמה חייבת להכיל בין 6 ל-100 תווים");
      return;
    }
    if (password !== confirm) {
      setError("הסיסמאות אינן תואמות");
      return;
    }
    if (!terms) {
      setError("יש לאשר את תנאי השימוש");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName, lastName, email, phone, password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.message ?? "ההרשמה נכשלה");
        return;
      }

      router.push("/login?registered=1");
    } catch {
      setError("שגיאת חיבור — נסה שוב");
    } finally {
      setSubmitting(false);
    }
  }

  const inputStyle = (extraPadding?: string) => ({
    paddingRight: extraPadding ?? "3rem",
    paddingLeft: "1rem",
  });

  return (
    <div
      className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden px-4 py-8"
      style={{ backgroundColor: C.bg, fontFamily: "var(--font-outfit), 'Outfit', sans-serif" }}
      dir="rtl"
    >
      {/* ── Glow orbs ─────────────────────────────────────────────────── */}
      <div
        ref={orb1Ref}
        style={{
          position: "fixed", borderRadius: "50%", filter: "blur(120px)",
          zIndex: 0, opacity: 0.4, width: 600, height: 600,
          background: "#6f00b4", top: -200, right: -100,
          transition: "transform 0.1s ease-out",
        }}
      />
      <div
        ref={orb2Ref}
        style={{
          position: "fixed", borderRadius: "50%", filter: "blur(120px)",
          zIndex: 0, opacity: 0.35, width: 500, height: 500,
          background: "#2eb5db", bottom: -100, left: -100,
          transition: "transform 0.1s ease-out",
        }}
      />

      {/* ── Header ────────────────────────────────────────────────────── */}
      <header className="relative z-10 text-center mb-10">
        <h1
          className="font-bold tracking-tighter bg-clip-text"
          style={{
            fontSize: 48, lineHeight: 1.1,
            background: `linear-gradient(135deg, ${C.primary}, ${C.secondary}, ${C.tertiary})`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            fontFamily: "var(--font-outfit), 'Outfit', sans-serif",
          }}
        >
          LUMINA LEADS
        </h1>
        <p style={{
          color: C.onSurfaceVar, fontSize: 18, fontWeight: 500, marginTop: 8,
        }}>
          הצטרפו לקהילת המקצוענים המובילה בישראל
        </p>
      </header>

      {/* ── Registration card ─────────────────────────────────────────── */}
      <main className="relative z-10 w-full max-w-2xl">
        <div
          className="lumina-glass rounded-[2rem] relative overflow-hidden"
          style={{ padding: "2.5rem" }}
        >
          {/* Decorative top accent */}
          <div style={{
            position: "absolute", top: 0, right: 0,
            width: 128, height: 2,
            background: `linear-gradient(to left, ${C.tertiary}, transparent)`,
          }} />

          {/* שלב ראשון: Google */}
          {GOOGLE_CLIENT_ID && !google && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 16 }}>
              <GoogleSignInButton text="signup_with" onCredential={handleGoogle} disabled={submitting} />
              <OrDivider color={C.outline} />
            </div>
          )}

          {google && (
            <div
              role="status"
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap",
                background: "rgba(215,186,255,0.08)", border: "1px solid rgba(215,186,255,0.3)",
                borderRadius: 12, padding: "10px 14px", marginBottom: 16,
                color: C.onSurface, fontSize: 14,
              }}
            >
              <span>
                מחובר עם Google כ-<b dir="ltr">{google.profile.email}</b> — נשאר רק להשלים שם וטלפון
              </span>
              <button
                type="button"
                onClick={cancelGoogleSignup}
                disabled={submitting}
                style={{ background: "none", border: "none", color: C.tertiary, fontSize: 14, fontWeight: 600, cursor: "pointer", padding: 0 }}
              >
                הרשמה בלי Google
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2" style={{ gap: 16, marginBottom: 16 }}>

              {/* שם פרטי */}
              <Field label="שם פרטי" icon="person" fieldId="reg-first-name">
                <input
                  id="reg-first-name"
                  className="lumina-input"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="ישראל"
                  autoComplete="given-name"
                  required
                  disabled={submitting}
                  style={inputStyle()}
                />
              </Field>

              {/* שם משפחה */}
              <Field label="שם משפחה" icon="badge" fieldId="reg-last-name">
                <input
                  id="reg-last-name"
                  className="lumina-input"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="ישראלי"
                  autoComplete="family-name"
                  required
                  disabled={submitting}
                  style={inputStyle()}
                />
              </Field>

              {/* אימייל */}
              <Field label="אימייל" icon="mail" fieldId="reg-email">
                <input
                  id="reg-email"
                  className="lumina-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="pro@lumina.io"
                  autoComplete="email"
                  required
                  readOnly={!!google}
                  disabled={submitting}
                  style={{ ...inputStyle(), ...(google ? { opacity: 0.7, cursor: "not-allowed" } : {}) }}
                />
              </Field>

              {/* טלפון */}
              <Field label="טלפון" icon="call" fieldId="reg-phone">
                <input
                  id="reg-phone"
                  className="lumina-input"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05X-XXXXXXX"
                  autoComplete="tel"
                  required
                  disabled={submitting}
                  style={inputStyle()}
                />
              </Field>

              {/* סיסמה — לא נדרשת בהרשמה עם Google */}
              {!google && (<>
              {/* סיסמה */}
              <Field label="סיסמה (לפחות 6 תווים)" icon="lock" colSpan2 fieldId="reg-password">
                <input
                  id="reg-password"
                  className="lumina-input"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  disabled={submitting}
                  style={{ paddingRight: "3rem", paddingLeft: "3rem" }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "הסתר סיסמה" : "הצג סיסמה"}
                  aria-pressed={showPass}
                  aria-controls="reg-password"
                  style={{
                    position: "absolute", left: 16, top: "50%",
                    transform: "translateY(-50%)",
                    background: "none", border: "none",
                    cursor: "pointer", color: C.outline, padding: 4,
                  }}
                >
                  <Icon name={showPass ? "visibility_off" : "visibility"} style={{ fontSize: 22 }} aria-hidden="true" />
                </button>
              </Field>

              {/* אימות סיסמה */}
              <Field label="אימות סיסמה" icon="lock_reset" colSpan2 fieldId="reg-confirm">
                <input
                  id="reg-confirm"
                  className="lumina-input"
                  type={showConf ? "text" : "password"}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  style={{ paddingRight: "3rem", paddingLeft: "3rem" }}
                />
                <button
                  type="button"
                  onClick={() => setShowConf((v) => !v)}
                  aria-label={showConf ? "הסתר אימות סיסמה" : "הצג אימות סיסמה"}
                  aria-pressed={showConf}
                  aria-controls="reg-confirm"
                  style={{
                    position: "absolute", left: 16, top: "50%",
                    transform: "translateY(-50%)",
                    background: "none", border: "none",
                    cursor: "pointer", color: C.outline, padding: 4,
                  }}
                >
                  <Icon name={showConf ? "visibility_off" : "visibility"} style={{ fontSize: 22 }} aria-hidden="true" />
                </button>
              </Field>
              </>)}

            </div>

            {/* עיר ומקצוע נקבעים ע"י המנהל */}
            <div
              role="note"
              style={{
                display: "flex", alignItems: "flex-start", gap: 8,
                background: "rgba(91,213,252,0.08)", border: "1px solid rgba(91,213,252,0.25)",
                borderRadius: 12, padding: "10px 14px", marginBottom: 16,
                color: C.onSurfaceVar, fontSize: 14,
              }}
            >
              <Icon name="location_on" style={{ fontSize: 20, color: C.tertiary, flexShrink: 0 }} aria-hidden="true" />
              <span>עיר הפעילות ותחום ההתמחות ייקבעו על ידי מנהל המערכת לאחר ההרשמה.</span>
            </div>

            {/* תנאי שימוש */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 8px", marginBottom: 16 }}>
              <input
                type="checkbox"
                id="terms"
                checked={terms}
                onChange={(e) => setTerms(e.target.checked)}
                style={{
                  width: 20, height: 20, accentColor: C.primary,
                  cursor: "pointer", flexShrink: 0,
                }}
              />
              <label
                htmlFor="terms"
                style={{
                  fontSize: 14, fontWeight: 600, letterSpacing: "0.05em",
                  color: C.onSurfaceVar, cursor: "pointer",
                }}
              >
                אני מסכים לתנאי השימוש ולמדיניות הפרטיות של{" "}
                <span style={{ color: C.tertiary }}>Lumina Elite</span>
              </label>
            </div>

            {/* שגיאה */}
            {error && (
              <div
                role="alert"
                aria-live="assertive"
                style={{
                  background: "rgba(255,180,171,0.1)",
                  border: "1px solid rgba(255,180,171,0.3)",
                  borderRadius: 12, padding: "10px 14px",
                  color: "#ffb4ab", fontSize: 14, marginBottom: 16,
                }}
              >
                {error}
              </div>
            )}

            {/* כפתור שליחה */}
            <button
              type="submit"
              disabled={submitting}
              className="lumina-gradient"
              style={{
                width: "100%", height: 64,
                border: "none", borderRadius: 16,
                fontFamily: "var(--font-outfit), 'Outfit', sans-serif",
                fontSize: 20, fontWeight: 500,
                color: C.onPrimary,
                cursor: submitting ? "not-allowed" : "pointer",
                opacity: submitting ? 0.7 : 1,
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                boxShadow: "0 8px 32px rgba(111,0,180,0.4)",
                transition: "transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
              }}
              onMouseEnter={(e) => { if (!submitting) e.currentTarget.style.transform = "scale(1.02) translateY(-2px)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1) translateY(0)"; }}
              onMouseDown={(e)  => { e.currentTarget.style.transform = "scale(0.95)"; }}
              onMouseUp={(e)    => { e.currentTarget.style.transform = "scale(1.02) translateY(-2px)"; }}
            >
              <span>{submitting ? "נרשם..." : google ? "השלמת ההרשמה" : "ליצירת חשבון פרימיום"}</span>
              {!submitting && (
                <Icon name="arrow_back" style={{ fontSize: 22 }} />
              )}
            </button>
          </form>

          {/* קישור לכניסה */}
          <div style={{ marginTop: 24, textAlign: "center" }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: C.onSurfaceVar }}>
              כבר רשום?{" "}
              <Link
                href="/login"
                style={{ color: C.secondary, fontWeight: 700, textDecoration: "none" }}
              >
                התחבר כאן
              </Link>
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer
        style={{ marginTop: 32, opacity: 0.4, display: "flex", alignItems: "center", gap: 16, transition: "opacity 0.3s" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.4"; }}
      >
        <div style={{ height: 1, width: 48, background: "linear-gradient(to left, #2e3139, transparent)" }} />
        <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: "0.2em", color: C.onSurfaceVar }}>
          SECURITY ENCRYPTED
        </span>
        <div style={{ height: 1, width: 48, background: "linear-gradient(to right, #2e3139, transparent)" }} />
      </footer>
    </div>
  );
}
