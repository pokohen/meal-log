import { useEffect, useRef } from "react";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { color, MAX_WIDTH, radius } from "../styles/theme";
import { CalendarView, type CalendarViewProps } from "./CalendarView";
import { WeekSummary } from "./WeekSummary";

type Props = CalendarViewProps & { onClose: () => void; mealRevision: number };

export function CalendarSheet({ onClose, mealRevision, ...viewProps }: Props) {
  const sheet = useRef<HTMLDivElement>(null);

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
        <CalendarView {...viewProps} />
        <WeekSummary selectedDate={viewProps.selectedDate} mealRevision={mealRevision} onSelect={viewProps.onSelect} />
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
