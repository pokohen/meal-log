const pad = (n: number) => String(n).padStart(2, "0");

export function toKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey() {
  return toKey(new Date());
}

export function shiftKey(key: string, days: number) {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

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
