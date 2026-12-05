"use client";

import dynamic from "next/dynamic";

// '오늘' 날짜와 식사 시간대를 사용자의 기기 시간으로 정하므로 브라우저에서만 그린다.
const MealApp = dynamic(() => import("./meal-app"), {
  ssr: false,
  loading: () => <p className="p-6 text-center text-zinc-500">불러오는 중…</p>,
});

export default function Page() {
  return <MealApp />;
}
