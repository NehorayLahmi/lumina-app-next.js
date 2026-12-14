"use client";

import { useEffect, useRef, useState } from "react";

// ─── כפתור "המשך עם Google" (Google Identity Services) ───────────────────────
// Google מחזיר ID token (credential) — הוא נשלח לשרת שמאמת אותו מול GOOGLE_CLIENT_ID.
// בלי NEXT_PUBLIC_GOOGLE_CLIENT_ID הכפתור לא מוצג.

const GSI_SRC = "https://accounts.google.com/gsi/client";

type GsiButtonOptions = {
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill";
  locale?: string;
  width?: number;
};

type GoogleIdApi = {
  initialize: (cfg: {
    client_id: string;
    callback: (res: { credential?: string }) => void;
    ux_mode?: "popup";
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (el: HTMLElement, opts: GsiButtonOptions) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

let gsiPromise: Promise<GoogleIdApi> | null = null;

function loadGsi(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  gsiPromise ??= new Promise<GoogleIdApi>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GSI_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () =>
      window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error("gsi"));
    script.onerror = () => {
      gsiPromise = null; // לאפשר ניסיון חוזר
      reject(new Error("gsi"));
    };
    document.head.appendChild(script);
  });
  return gsiPromise;
}

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export function GoogleSignInButton({
  onCredential,
  text = "continue_with",
  disabled = false,
}: {
  onCredential: (credential: string) => void;
  text?: GsiButtonOptions["text"];
  disabled?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  // ה-callback של Google נקבע פעם אחת ב-initialize — מפנים דרך ref לגרסה העדכנית
  const cbRef = useRef(onCredential);
  useEffect(() => { cbRef.current = onCredential; }, [onCredential]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let active = true;
    loadGsi()
      .then((gsi) => {
        if (!active || !ref.current) return;
        gsi.initialize({
          client_id: GOOGLE_CLIENT_ID,
          ux_mode: "popup",
          callback: (res) => { if (res.credential) cbRef.current(res.credential); },
        });
        gsi.renderButton(ref.current, {
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text,
          locale: "he",
          width: Math.min(ref.current.offsetWidth || 360, 400),
        });
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [text]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <div
        ref={ref}
        aria-busy={disabled}
        style={{
          width: "100%", minHeight: 44, display: "flex", justifyContent: "center",
          opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? "none" : "auto",
        }}
      />
      {failed && (
        <p role="alert" style={{ fontSize: 13, color: "#ffb4ab" }}>
          לא ניתן לטעון את ההתחברות עם Google — בדוק את החיבור ונסה שוב
        </p>
      )}
    </div>
  );
}

/** קו מפריד "או" בין Google לטופס הרגיל */
export function OrDivider({ color = "#968e9c" }: { color?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "4px 0" }} aria-hidden="true">
      <div style={{ flex: 1, height: 1, background: `${color}44` }} />
      <span style={{ fontSize: 13, color }}>או</span>
      <div style={{ flex: 1, height: 1, background: `${color}44` }} />
    </div>
  );
}
