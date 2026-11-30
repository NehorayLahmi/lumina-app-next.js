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

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ error?: string; user?: AuthUser }>;
  logout: () => Promise<void>;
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

  const login = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ error?: string; user?: AuthUser }> => {
      // שגיאת רשת / תשובה לא תקינה מוחזרות כ-error — לא נזרקות (אחרת הכפתור נתקע על "מתחבר...")
      let res: Response;
      try {
        res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        return { error: "שגיאת חיבור — נסה שוב" };
      }
      const data = await res.json().catch(() => ({}));

      if (!res.ok) return { error: data.message ?? "התחברות נכשלה" };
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

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
