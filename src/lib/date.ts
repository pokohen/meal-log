const pad = (n: number) => String(n).padStart(2, "0");

export function toKey(d: Date) {
  return `${String(d.getFullYear()).padStart(4, "0")}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey() {
  return toKey(new Date());
}

export function shiftKey(key: string, days: number) {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

export function monthKey(date: string) {
  return date.slice(0, 7);
}

export function shiftMonth(month: string, months: number) {
  const d = new Date(`${month}-01T00:00:00`);
  d.setMonth(d.getMonth() + months);
  return monthKey(toKey(d));
}

export function monthGrid(month: string) {
  const first = new Date(`${month}-01T00:00:00`);
  const last = new Date(first);
  last.setMonth(last.getMonth() + 1, 0);
  const offset = first.getDay();
  return Array.from({ length: offset + last.getDate() }, (_, i) =>
    i < offset ? null : `${month}-${pad(i - offset + 1)}`,
  );
}

export const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** '오늘', '어제', 또는 '12월 3일 수요일' */
export function dateTitle(key: string) {
  const today = todayKey();
  if (key === today) return "오늘";
  if (key === shiftKey(today, -1)) return "어제";
  const d = new Date(`${key}T00:00:00`);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`;
}

export function dateSubtitle(key: string) {
  const d = new Date(`${key}T00:00:00`);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일`;
}
