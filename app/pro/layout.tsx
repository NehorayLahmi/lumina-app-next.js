import { AuthProvider } from "@/context/AuthContext";

// ה-AuthProvider נטען רק באזורים שצריכים משתמש מחובר — לא בדפי הנחיתה הציבוריים
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
