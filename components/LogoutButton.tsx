"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Icon } from "@/components/icons/Icon";

export default function LogoutButton() {
  const router = useRouter();
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    const { error } = await logout();
    setBusy(false);
    // כישלון: המשתמש נשאר מחובר ולא מועבר למסך התחברות
    if (error) {
      window.alert(error);
      return;
    }
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      onClick={handleLogout}
      disabled={busy}
      title="התנתק"
      className="text-gray-400 hover:text-red-500 border border-gray-700 hover:border-red-500 p-1.5 rounded-4xl transition-colors flex items-center justify-center"
    >
      <Icon name="logout" style={{ fontSize: 18 }} />
    </button>
  );
}
