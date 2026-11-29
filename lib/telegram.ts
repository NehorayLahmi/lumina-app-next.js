const API = "https://api.telegram.org";

export async function sendTelegram(chatId: string, text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return;
  try {
    await fetch(`${API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
  } catch {
    // non-critical — don't fail the request if Telegram is down
  }
}

/** Escaping לערך דינמי בהודעת HTML של טלגרם — פעם אחת, על הערך הגולמי, בנקודת השילוב */
export function escapeHtml(value: unknown): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildLeadMessage(p: {
  clientName: string;
  clientPhone: string;
  city: string;
  profession: string;
}) {
  return (
    `🔔 <b>ליד חדש הגיע!</b>\n\n` +
    `👤 <b>שם לקוח:</b> ${escapeHtml(p.clientName)}\n` +
    `📞 <b>טלפון:</b> ${escapeHtml(p.clientPhone)}\n` +
    `📍 <b>עיר:</b> ${escapeHtml(p.city)}\n` +
    `🛠 <b>שירות:</b> ${escapeHtml(p.profession)}`
  );
}

export function buildCallMessage(p: {
  callerPhone: string;
  city: string;
  profession: string;
}) {
  return (
    `📞 <b>שיחה נכנסת!</b>\n\n` +
    `📱 <b>מתקשר:</b> ${escapeHtml(p.callerPhone)}\n` +
    `📍 <b>עיר:</b> ${escapeHtml(p.city)}\n` +
    `🛠 <b>שירות:</b> ${escapeHtml(p.profession)}`
  );
}
