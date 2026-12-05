import styled from "@emotion/styled";
import { monthGrid, monthKey, shiftMonth, todayKey, WEEKDAYS } from "../lib/date";
import { color } from "../styles/theme";

export type CalendarViewProps = {
  month: string;
  selectedDate: string;
  recordedDays?: ReadonlySet<string>;
  onMonthChange: (month: string) => void;
  onSelect: (date: string) => void;
};

export function CalendarView({ month, selectedDate, recordedDays, onMonthChange, onSelect }: CalendarViewProps) {
  const today = todayKey();
  const [year, monthNumber] = month.split("-");

  return (
    <>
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
    </>
  );
}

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
