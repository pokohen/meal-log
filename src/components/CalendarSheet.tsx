import { useEffect, useRef } from "react";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { monthGrid, monthKey, shiftMonth, todayKey, WEEKDAYS } from "../lib/date";
import { color, MAX_WIDTH, radius } from "../styles/theme";

type Props = {
  month: string;
  selectedDate: string;
  recordedDays?: ReadonlySet<string>;
  onMonthChange: (month: string) => void;
  onSelect: (date: string) => void;
  onClose: () => void;
};

export function CalendarSheet({ month, selectedDate, recordedDays, onMonthChange, onSelect, onClose }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const today = todayKey();
  const [year, monthNumber] = month.split("-");

  useEffect(() => {
    const opener = document.activeElement;
    const overflow = document.body.style.overflow;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    sheet.current?.focus();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [onClose]);

  return (
    <>
      <Dim onClick={onClose} />
      <Sheet ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="calendar-title">
        <Handle />
        <MonthHeader>
          <MonthButton
            aria-label="이전 달"
            disabled={month === "0001-01"}
            onClick={() => onMonthChange(shiftMonth(month, -1))}
          >
            ‹
          </MonthButton>
          <h2 id="calendar-title" aria-live="polite">
            {year}년 {Number(monthNumber)}월
          </h2>
          <MonthButton
            aria-label="다음 달"
            disabled={month >= monthKey(today)}
            onClick={() => onMonthChange(shiftMonth(month, 1))}
          >
            ›
          </MonthButton>
        </MonthHeader>
        <Grid>
          {WEEKDAYS.map((day) => (
            <Weekday key={day}>{day}</Weekday>
          ))}
          {monthGrid(month).map((day, i) => {
            if (day === null) return <span key={i} aria-hidden="true" />;
            const hasRecord = recordedDays?.has(day);
            return (
              <DayButton
                key={day}
                aria-label={hasRecord ? `${day}, 기록 있음` : day}
                aria-current={day === today ? "date" : undefined}
                aria-pressed={day === selectedDate}
                disabled={day > today}
                onClick={() => onSelect(day)}
              >
                <span>{Number(day.slice(-2))}</span>
                {hasRecord && <Dot aria-hidden="true" />}
              </DayButton>
            );
          })}
        </Grid>
        <Caption aria-live="polite">
          {recordedDays && (recordedDays.size ? `기록 있는 날 ${recordedDays.size}일` : "이 달엔 기록이 없어요")}
        </Caption>
      </Sheet>
    </>
  );
}

const fadeIn = keyframes`from { opacity: 0; } to { opacity: 1; }`;
const slideUp = keyframes`from { transform: translate(-50%, 100%); } to { transform: translate(-50%, 0); }`;

const Dim = styled.div`
  position: fixed;
  inset: 0;
  z-index: 20;
  background: ${color.dim};
  animation: ${fadeIn} 0.2s ease;
`;

const Sheet = styled.div`
  position: fixed;
  left: 50%;
  bottom: 0;
  z-index: 21;
  transform: translateX(-50%);
  width: 100%;
  max-width: ${MAX_WIDTH}px;
  max-height: 85dvh;
  overflow-y: auto;
  padding: 8px 20px calc(16px + env(safe-area-inset-bottom));
  border-radius: ${radius.xl}px ${radius.xl}px 0 0;
  background: ${color.white};
  animation: ${slideUp} 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
`;

const Handle = styled.div`
  width: 36px;
  height: 4px;
  margin: 4px auto 16px;
  border-radius: 2px;
  background: ${color.grey200};
`;

const MonthHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;

  h2 {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
  }
`;

const MonthButton = styled.button`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  font-size: 26px;
  line-height: 1;
  color: ${color.grey600};

  &:active:not(:disabled) {
    background: ${color.grey200};
  }
  &:disabled {
    color: ${color.grey300};
    cursor: default;
  }
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  text-align: center;
`;

const Weekday = styled.span`
  padding: 6px 0;
  font-size: 13px;
  color: ${color.grey600};
`;

const DayButton = styled.button`
  position: relative;
  display: grid;
  place-items: center;
  min-height: 44px;
  font-size: 15px;
  font-weight: 600;
  color: ${color.grey800};

  span {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
  }
  &[aria-current="date"] {
    color: ${color.blue500};
  }
  &[aria-pressed="true"] span {
    background: ${color.grey800};
    color: ${color.white};
  }
  &:disabled {
    color: ${color.grey300};
    cursor: default;
  }
`;

const Dot = styled.i`
  position: absolute;
  left: 50%;
  bottom: 1px;
  transform: translateX(-50%);
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: ${color.blue500};
`;

const Caption = styled.p`
  min-height: 20px;
  margin: 12px 0 0;
  text-align: center;
  font-size: 13px;
  color: ${color.grey600};
`;
