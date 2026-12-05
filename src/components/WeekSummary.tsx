import { useEffect, useState } from "react";
import styled from "@emotion/styled";
import { api } from "../lib/api";
import { shiftKey, todayKey, WEEKDAYS } from "../lib/date";
import { DAILY_GOALS } from "../lib/nutrition";
import { color } from "../styles/theme";
import { Chip } from "./ui";

type DayTotal = { day: string; kcal: number };
type Props = { selectedDate: string; mealRevision: number; onSelect: (day: string) => void };

export function WeekSummary({ selectedDate, mealRevision, onSelect }: Props) {
  const weekday = new Date(`${selectedDate}T00:00:00`).getDay();
  const monday = shiftKey(selectedDate, -((weekday + 6) % 7));
  const sunday = shiftKey(monday, 6);
  const today = todayKey();
  const eligibleDays = Array.from({ length: 7 }, (_, i) => shiftKey(monday, i))
    .filter((day) => day <= today);
  const [result, setResult] = useState<{ monday: string; revision: number; days: DayTotal[] | null }>();
  const current = result?.monday === monday ? result : undefined;
  const loading = current?.revision !== mealRevision;
  const totals = new Map(current?.days?.map(({ day, kcal }) => [day, kcal]));
  const missing = eligibleDays.filter((day) => !totals.has(day));
  const count = eligibleDays.length - missing.length;
  const average = count ? eligibleDays.reduce((sum, day) => sum + (totals.get(day) ?? 0), 0) / count : 0;

  useEffect(() => {
    let active = true;
    api<{ days: DayTotal[] }>(`/api/meals?from=${monday}&to=${sunday}`)
      .then(({ days }) => {
        if (active) setResult({ monday, revision: mealRevision, days });
      })
      .catch(() => {
        if (active) setResult({ monday, revision: mealRevision, days: null });
      });
    return () => {
      active = false;
    };
  }, [monday, sunday, mealRevision]);

  return (
    <Section>
      <h3>{monday <= today && today <= sunday
        ? "이번 주"
        : `${Number(monday.slice(-5, -3))}월 ${Number(monday.slice(-2))}일 주`}</h3>
      <Details aria-live="polite" aria-busy={loading} $loading={loading}>
        {current?.days ? (
          <>
            <Average $over={average > DAILY_GOALS.kcal}>
              {count ? `하루 평균 ${Math.round(average).toLocaleString("ko-KR")}kcal` : "아직 기록이 없어요"}
            </Average>
            <p>기록한 날 {count}/{eligibleDays.length}일</p>
            {missing.length > 0 && (
              <>
                <p>아직 안 채운 날도 채워보세요</p>
                <Pills>
                  {missing.map((day) => (
                    <DayPill key={day} type="button" $active={false} disabled={loading} onClick={() => onSelect(day)}>
                      {WEEKDAYS[new Date(`${day}T00:00:00`).getDay()]} {Number(day.slice(-2))}일
                    </DayPill>
                  ))}
                </Pills>
              </>
            )}
          </>
        ) : <p>{loading ? "주간 기록을 불러오고 있어요…" : "주간 기록을 불러오지 못했어요."}</p>}
      </Details>
    </Section>
  );
}

const Section = styled.section`
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid ${color.grey200};

  h3 {
    margin: 0 0 6px;
    font-size: 15px;
  }
`;

const Details = styled.div<{ $loading: boolean }>`
  min-height: 55px;
  opacity: ${(p) => (p.$loading ? 0.55 : 1)};

  p {
    margin: 4px 0;
    font-size: 13px;
    color: ${color.grey600};
  }
`;

const Average = styled.strong<{ $over: boolean }>`
  font-size: 20px;
  color: ${(p) => (p.$over ? color.orange600 : color.grey800)};
`;

const Pills = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
`;

const DayPill = styled(Chip)`
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
`;
