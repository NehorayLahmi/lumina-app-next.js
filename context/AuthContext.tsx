"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";

export interface AuthUser {
  userId: string;
  email: string;
  role: "ADMIN" | "PRO";
  proProfileId: string | null;
}

/** פרטים שמגיעים מ-Google למשתמש חדש — למילוי מוקדם של טופס ההרשמה */
export interface GoogleProfile {
  email: string;
  firstName: string;
  lastName: string;
}

export interface GoogleRegistration {
  credential: string;
  firstName: string;
  lastName: string;
  phone: string;
  terms: boolean;
}

export type AuthResult =
  | { error: string; user?: undefined; needsRegistration?: undefined }
  | { user: AuthUser; error?: undefined; needsRegistration?: undefined }
  | { needsRegistration: true; profile: GoogleProfile; error?: undefined; user?: undefined };

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ error?: string; user?: AuthUser }>;
  /** התחברות עם Google. משתמש חדש → needsRegistration + פרטי Google להשלמת ההרשמה */
  loginWithGoogle: (credential: string) => Promise<AuthResult>;
  /** הרשמת נציג חדש מחשבון Google — מחבר אותו מיד */
  registerWithGoogle: (data: GoogleRegistration) => Promise<{ error?: string; user?: AuthUser }>;
  /** התנתקות. מחזיר error אם השרת לא אישר — במקרה כזה המשתמש נשאר מחובר */
  logout: () => Promise<{ error?: string }>;
  /**
   * Session פג (השרת החזיר 401): מנסה למחוק את העוגייה ומנקה את המשתמש מהזיכרון בכל מקרה —
   * ה-Session כבר לא תקף. לשימוש רק בתגובה ל-401, לא ל-Logout רגיל ולא לשגיאות שרת זמניות.
   */
  expireSession: () => Promise<void>;
  /** סנכרון מול השרת: Session תקף → המשתמש, 401 → ריק, שגיאה זמנית → ללא שינוי */
  revalidate: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Rehydrate session from HttpOnly cookie via the /api/auth/me route
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? (r.json() as Promise<AuthUser>) : null))
      .then((data) => setUser(data ?? null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  /**
   * POST לנתיב התחברות. שגיאת רשת / תשובה לא תקינה מוחזרות כ-error — לא נזרקות
   * (אחרת הכפתור נתקע על "מתחבר..."). תשובת needsRegistration (Google, משתמש חדש) מוחזרת כמו שהיא.
   */
  const postAuth = useCallback(
    async (url: string, body: unknown): Promise<AuthResult> => {
      let res: Response;
      try {
        res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } catch {
        return { error: "שגיאת חיבור — נסה שוב" };
      }
      const data = await res.json().catch(() => ({}));

      if (!res.ok) return { error: data.message ?? "התחברות נכשלה" };
      if (data.needsRegistration) return { needsRegistration: true, profile: data.profile as GoogleProfile };
      if (!data.user) return { error: "שגיאת שרת — נסה שוב מאוחר יותר" };

      const authUser: AuthUser = {
        userId: data.user.id ?? data.user.userId,
        email: data.user.email,
        role: data.user.role,
        proProfileId: data.user.proProfile?.id ?? data.user.proProfileId ?? null,
      };
      setUser(authUser);
      return { user: authUser };
    },
    []
  );

  const login = useCallback(
    (email: string, password: string) =>
      postAuth("/api/auth/login", { email, password }) as Promise<{ error?: string; user?: AuthUser }>,
    [postAuth]
  );

  const loginWithGoogle = useCallback(
    (credential: string) => postAuth("/api/auth/google", { credential }),
    [postAuth]
  );

  const registerWithGoogle = useCallback(
    (data: GoogleRegistration) =>
      postAuth("/api/auth/google/register", data) as Promise<{ error?: string; user?: AuthUser }>,
    [postAuth]
  );

  // המשתמש מנוקה מהזיכרון רק אחרי שהשרת אישר את מחיקת העוגייה.
  // בכישלון — מוחזרת שגיאה, והמשתמש נשאר מחובר (העוגייה עדיין קיימת).
  const logout = useCallback(async (): Promise<{ error?: string }> => {
    let res: Response;
    try {
      res = await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      return { error: "שגיאת חיבור — ההתנתקות לא בוצעה, נסה שוב" };
    }
    if (!res.ok) return { error: "ההתנתקות נכשלה — נסה שוב" };
    setUser(null);
    return {};
  }, []);

  const expireSession = useCallback(async (): Promise<void> => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
  }, []);

  const revalidate = useCallback(async (): Promise<void> => {
    try {
      const r = await fetch("/api/auth/me", { cache: "no-store" });
      if (r.ok) {
        const data = (await r.json().catch(() => null)) as AuthUser | null;
        if (data) setUser(data);
      } else if (r.status === 401) {
        setUser(null);
      }
      // 5xx / תשובה לא צפויה — לא משנים את המצב
    } catch {
      // שגיאת רשת — לא משנים את המצב
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, registerWithGoogle, logout, expireSession, revalidate }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
