/** תווית תצוגה לערך מהרשימה. null/ריק (עיר/מקצוע שהמנהל טרם הגדיר) → "לא הוגדר" */
/** נציג שנרשם בעצמו ועדיין לא הוגדרו לו עיר ומקצוע */
export const needsCompletion = (p: { city: string | null; profession: string | null }) =>
  !p.city || !p.profession;

export const labelOf = (list: { value: string; label: string }[], val: string | null | undefined) =>
  !val ? "לא הוגדר" : list.find((x) => x.value === val)?.label ?? val;

export function formatDate(iso: string) {
  const d = new Date(iso);
  const dd   = String(d.getDate()).padStart(2, "0");
  const mm   = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh   = String(d.getHours()).padStart(2, "0");
  const min  = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function formatDuration(sec: number) {
  if (!sec) return "—";
  const m = Math.floor(sec / 60), s = sec % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, "0")} דק'` : `${s} שנ'`;
}
