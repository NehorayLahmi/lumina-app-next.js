export function isValidEmail(email: string): boolean {
  return /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(email);
}

/**
 * מספר טלפון ישראלי — אותם כללים כמו בשרת (normalizeIsraeliPhone).
 * מתקבל: 0501234567, 050-123-4567, +972501234567, +972-50-1234567, 972501234567.
 * הנרמול לפורמט שמתחיל ב-0 נעשה בשרת לפני השמירה.
 */
export function normalizeIsraeliPhone(phone: string): string | null {
  let d = phone.trim().replace(/[\s\-().]/g, "");
  if (d.startsWith("+972")) d = "0" + d.slice(4);
  else if (d.startsWith("972")) d = "0" + d.slice(3);
  return /^0[0-9]{8,9}$/.test(d) ? d : null;
}

export const PHONE_ERROR = "מספר טלפון לא תקין — יש להזין מספר ישראלי (לדוגמה: 050-1234567 או ‎+972-50-1234567)";

export function isValidPhone(phone: string): boolean {
  return normalizeIsraeliPhone(phone) !== null;
}

// אותיות עברית/אנגלית, רווח רגיל בלבד (לא Tab/ירידת שורה), מקף וגרשיים (' ’ ׳ ״) — 2–50 תווים
export function isValidName(name: string): boolean {
  return /^[֐-׿יִ-ﭏa-zA-Z '’\-]{2,50}$/.test(name);
}

export function isValidPassword(pass: string): boolean {
  return pass.length >= 6 && pass.length <= 100;
}

// עיר / מקצוע — אותו פורמט שהשרת דורש (a-z, 0-9, מקפים), 2–50 תווים
export function isValidSlug(val: string): boolean {
  return /^[a-z0-9-]{2,50}$/.test(val);
}

/** בדיקת שדות פרופיל נציג (טפסי המנהל) — אותם כללים כמו בשרת. מחזיר הודעת שגיאה או "" */
export function proFieldsError(f: {
  firstName: string; lastName: string; phone: string; city: string; profession: string; pricePerLead: number;
}): string {
  if (!isValidName(f.firstName.trim()) || !isValidName(f.lastName.trim()))
    return "שם לא תקין — יש להזין שם בעברית או באנגלית בלבד (2–50 תווים)";
  if (!isValidPhone(f.phone.trim()))
    return PHONE_ERROR;
  if (!isValidSlug(f.city) || !isValidSlug(f.profession))
    return "עיר / מקצוע לא תקינים — אותיות באנגלית קטנות, ספרות ומקפים בלבד (2–50 תווים)";
  if (!Number.isInteger(f.pricePerLead) || f.pricePerLead < 0)
    return "מחיר לליד חייב להיות מספר שלם 0 ומעלה";
  return "";
}
