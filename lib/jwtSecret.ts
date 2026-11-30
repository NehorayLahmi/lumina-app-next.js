// ─── JWT secret (צד Next) ─────────────────────────────────────────────────────
// אין מפתח ברירת מחדל: JWT_SECRET חסר או ריק → כשל (fail closed).
// הקריאה נעשית בזמן ריצה בלבד (לא בטעינת המודול), כדי ש-build לא ייכשל כשהמשתנה מוגדר רק בזמן ריצה.
// הערך עצמו לעולם לא מודפס ללוג או מוחזר בהודעת שגיאה.

export class MissingJwtSecretError extends Error {
  constructor() {
    super("JWT_SECRET is not configured");
    this.name = "MissingJwtSecretError";
  }
}

export function getJwtSecretKey(): Uint8Array {
  const value = process.env.JWT_SECRET;
  if (typeof value !== "string" || value.trim().length === 0) throw new MissingJwtSecretError();
  return new TextEncoder().encode(value);
}
