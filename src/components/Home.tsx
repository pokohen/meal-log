import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled from "@emotion/styled";
import { api, streamApi } from "../lib/api";
import { dateSubtitle, dateTitle, monthKey, shiftKey, todayKey } from "../lib/date";
import { sumNutrients } from "../lib/nutrition";
import { MEAL_EMOJI, MEAL_TYPES, type Meal, type MealItem, type ParseAnswer, type ParseResult, type StreamEvent } from "../lib/types";
import { useIsDesktop } from "../lib/useIsDesktop";
import { color, DESKTOP_MIN, MAX_WIDTH, radius } from "../styles/theme";
import { CalendarSheet } from "./CalendarSheet";
import { CalendarView } from "./CalendarView";
import { ConfirmSheet } from "./ConfirmSheet";
import { MealList } from "./MealList";
import { AskCard } from "./AskCard";
import { ExerciseCard } from "./ExerciseCard";
import { WeekSummary } from "./WeekSummary";
import { SummaryCard } from "./SummaryCard";
import { ParseProgress } from "./ParseProgress";
import { QuestionThread, type QuestionTurn } from "./QuestionThread";
import { AppFooter } from "./AppFooter";
import { Button, Chip, Dots, TextField } from "./ui";

type MealType = (typeof MEAL_TYPES)[number];
const STEP_NAMES = new Map([
  ["split", "음식 나누기"],
  ["resolve", "검색"],
  ["joinLookups", "웹 검색"],
]);
const EMPTY_MEALS: Meal[] = [];
const PANEL_WIDTH = 320;
const COLUMN_GAP = 24;
const HEADER_TOP = 28;
const DESKTOP_MEDIA = `@media (min-width: ${DESKTOP_MIN}px)`;
const DESKTOP_CONTENT_CENTER = `calc(50% + ${(PANEL_WIDTH + COLUMN_GAP) / 2}px)`;

function guessMealType(): MealType {
  const h = new Date().getHours();
  if (h < 10) return "아침";
  if (h < 15) return "점심";
  if (h < 21) return "저녁";
  return "간식";
}

export function Home() {
  const [date, setDate] = useState(todayKey);
  const [mealResult, setMealResult] = useState<{ date: string; revision: number; meals: Meal[] }>();
  const [mealRevision, setMealRevision] = useState(0);
  const [dayRevisions, setDayRevisions] = useState<Record<string, number>>({});
  const dayRevision = dayRevisions[date] ?? 0;
  const meals = mealResult?.date === date ? mealResult.meals : EMPTY_MEALS;
  const [mealType, setMealType] = useState<MealType>(guessMealType);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<{ raw: string; items: MealItem[] } | null>(null);
  const [busy, setBusy] = useState<"parse" | "save" | null>(null);
  const [thread, setThread] = useState<{
    id: string;
    raw: string;
    turns: QuestionTurn[];
  } | null>(null);
  const [progress, setProgress] = useState("");
  const [completed, setCompleted] = useState<string[]>([]);
  const pendingAnswer = useRef<symbol | null>(null);
  const [toast, setToast] = useState("");
  const isDesktop = useIsDesktop();
  const [calendarMonth, setCalendarMonth] = useState<string | null>(null);
  const [panelMonth, setPanelMonth] = useState(() => monthKey(date));
  const sheetMonth = isDesktop ? null : calendarMonth;
  const visibleMonth = isDesktop ? panelMonth : sheetMonth;
  const [recordedDays, setRecordedDays] = useState(() => new Map<string, Set<string>>());
  const monthRequests = useRef(new Map<string, symbol>());

  if (isDesktop && calendarMonth !== null) setCalendarMonth(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? "" : t)), 2500);
  }, []);

  useEffect(() => {
    let active = true;
    api<{ meals: Meal[] }>(`/api/meals?date=${date}`)
      .then((r) => {
        if (active) setMealResult({ date, revision: dayRevision, meals: r.meals });
      })
      .catch((e: Error) => {
        if (active) showToast(e.message);
      });
    return () => {
      active = false;
    };
  }, [date, dayRevision, showToast]);

  useEffect(() => {
    if (!visibleMonth || recordedDays.has(visibleMonth) || monthRequests.current.has(visibleMonth)) return;

    const requests = monthRequests.current;
    const request = Symbol();
    requests.set(visibleMonth, request);
    api<{ days: string[] }>(`/api/meals?month=${visibleMonth}`)
      .then(({ days }) => {
        if (requests.get(visibleMonth) !== request) return;
        setRecordedDays((cache) => new Map(cache).set(visibleMonth, new Set(days)));
      })
      .catch((e: Error) => {
        if (requests.get(visibleMonth) === request) showToast(e.message);
      })
      .finally(() => {
        if (requests.get(visibleMonth) === request) requests.delete(visibleMonth);
      });
  }, [visibleMonth, recordedDays, showToast]);

  function refreshMeals(affectedDate: string) {
    const month = monthKey(affectedDate);
    monthRequests.current.delete(month);
    setRecordedDays((cache) => {
      const next = new Map(cache);
      next.delete(month);
      return next;
    });
    setMealRevision((revision) => revision + 1);
    setDayRevisions((revisions) => ({ ...revisions, [affectedDate]: (revisions[affectedDate] ?? 0) + 1 }));
  }

  const total = useMemo(() => sumNutrients(meals), [meals]);
  const isToday = date === todayKey();

  function onParseEvent(event: StreamEvent) {
    if (event.type === "progress") {
      if (event.step === "webLookupDone") {
        setCompleted((steps) => [...steps, event.label]);
        setProgress((label) => label === `'${event.item}' 웹에서 찾는 중` ? "웹 검색 중" : label);
      } else {
        setProgress(event.label);
      }
    } else {
      const step = STEP_NAMES.get(event.node);
      if (step) setCompleted((steps) => steps.includes(step) ? steps : [...steps, step]);
    }
  }

  function clearProgress() {
    setProgress("");
    setCompleted([]);
  }

  async function analyze(e: React.FormEvent) {
    e.preventDefault();
    const raw = text.trim();
    if (!raw || busy || thread) return;
    setBusy("parse");
    try {
      const result = await streamApi<ParseResult>("/api/parse", { text: raw }, onParseEvent);
      handleParseResult(result, raw, []);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      clearProgress();
      setBusy(null);
    }
  }

  function handleParseResult(result: ParseResult, raw: string, turns: QuestionTurn[]) {
    if (result.status === "question") {
      setThread({ id: result.threadId, raw, turns: [...turns, { question: result.question }] });
      return;
    }
    setThread(null);
    if (result.items.length === 0) {
      showToast("음식을 찾지 못했어요. 다르게 적어 볼까요?");
    } else {
      setDraft({ raw, items: result.items });
    }
  }

  async function answerQuestion(answer: ParseAnswer, label: string) {
    if (!thread || pendingAnswer.current) return;
    const request = Symbol();
    pendingAnswer.current = request;
    const turns = thread.turns.map((turn, index) =>
      index === thread.turns.length - 1 ? { ...turn, reply: label } : turn,
    );
    setThread({ ...thread, turns });
    try {
      const result = await streamApi<ParseResult>("/api/parse-answer", { threadId: thread.id, answer }, (event) => {
        if (pendingAnswer.current === request) onParseEvent(event);
      });
      if (pendingAnswer.current === request) handleParseResult(result, thread.raw, turns);
    } catch (err) {
      if (pendingAnswer.current !== request) return;
      setThread(thread);
      showToast((err as Error).message);
    } finally {
      if (pendingAnswer.current === request) {
        pendingAnswer.current = null;
        clearProgress();
      }
    }
  }

  function cancelThread() {
    pendingAnswer.current = null;
    clearProgress();
    setThread(null);
  }

  const patchItem = (i: number, fn: (it: MealItem) => MealItem) =>
    setDraft((d) => d && { ...d, items: d.items.map((it, idx) => (idx === i ? fn(it) : it)) });

  // 수량을 바꾸면 중량도 같은 비율로 바뀐다.
  const setQuantity = (i: number, quantity: number) =>
    patchItem(i, (it) => ({
      ...it,
      quantity,
      grams: Math.round((it.grams / it.quantity) * quantity * 10) / 10,
    }));

  const setGrams = (i: number, grams: number) => patchItem(i, (it) => ({ ...it, grams }));

  const removeItem = (i: number) =>
    setDraft((d) => d && { ...d, items: d.items.filter((_, idx) => idx !== i) });

  async function confirm() {
    if (!draft) return;
    setBusy("save");
    try {
      await api("/api/meals", {
        body: { eatenOn: date, mealType, rawInput: draft.raw, items: draft.items },
      });
      setDraft(null);
      setText("");
      showToast(`${mealType} 기록을 저장했어요`);
      refreshMeals(date);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function deleteMeal(id: number) {
    try {
      await api(`/api/meals?id=${id}`, { method: "DELETE" });
      showToast("기록을 삭제했어요");
      refreshMeals(date);
    } catch (err) {
      showToast((err as Error).message);
    }
  }

  const closeSheet = useCallback(() => setDraft(null), []);
  const closeCalendar = useCallback(() => setCalendarMonth(null), []);
  const openCalendar = () => setCalendarMonth(monthKey(date));

  function selectDate(day: string) {
    if (day === date) return;
    setDate(day);
    setPanelMonth(monthKey(day));
  }

  const title = (
    <>
      <h1>{dateTitle(date)}</h1>
      <span>{dateSubtitle(date)}</span>
    </>
  );

  const parseStatus = <ParseProgress label={progress || "분석 중"} completed={completed} />;

  const composer = (
    <Composer inert={sheetMonth !== null} onSubmit={analyze}>
      <Chips role="radiogroup" aria-label="식사 구분">
        {MEAL_TYPES.map((t) => (
          <Chip
            key={t}
            type="button"
            role="radio"
            aria-checked={mealType === t}
            $active={mealType === t}
            onClick={() => setMealType(t)}
          >
            <span aria-hidden>{MEAL_EMOJI[t]}</span>
            {t}
          </Chip>
        ))}
      </Chips>
      <InputRow>
        <TextField
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="제육덮밥, 계란 2개, 밥 반공기"
          enterKeyHint="send"
          disabled={busy === "parse" || thread !== null}
        />
        <Button type="submit" $size="md" disabled={busy !== null || thread !== null || !text.trim()} style={{ width: 76 }}>
          {busy === "parse" ? <Dots /> : "분석"}
        </Button>
      </InputRow>
      {busy === "parse" && parseStatus}
      {thread && (
        <QuestionThread turns={thread.turns} progress={parseStatus} onAnswer={answerQuestion} onCancel={cancelThread} />
      )}
    </Composer>
  );

  return (
    <Page>
      {isDesktop && (
        <CalendarPanel aria-label="달력">
          <CalendarView
            month={panelMonth}
            selectedDate={date}
            recordedDays={recordedDays.get(panelMonth)}
            onMonthChange={setPanelMonth}
            onSelect={selectDate}
          />
          <WeekSummary selectedDate={date} mealRevision={mealRevision} onSelect={selectDate} />
        </CalendarPanel>
      )}
      <Column>
        <Header inert={sheetMonth !== null}>
          {!isDesktop && (
            <CalendarButton aria-label="달력 열기" aria-haspopup="dialog" onClick={openCalendar}>
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="16" rx="3" />
                <path d="M8 3v4m8-4v4M3 10h18" />
              </svg>
            </CalendarButton>
          )}
          <NavButton aria-label="이전 날" onClick={() => selectDate(shiftKey(date, -1))}>
            ‹
          </NavButton>
          {isDesktop ? (
            <Title as="div">{title}</Title>
          ) : (
            <Title aria-haspopup="dialog" onClick={openCalendar}>{title}</Title>
          )}
          <NavButton aria-label="다음 날" disabled={isToday} onClick={() => selectDate(shiftKey(date, 1))}>
            ›
          </NavButton>
        </Header>

        <Content inert={sheetMonth !== null}>
          {isDesktop && composer}
          <SummaryCard total={total} />
          <ExerciseCard
            key={`${date}:${dayRevision}`}
            date={date}
            kcal={mealResult?.revision === dayRevision ? total.kcal : 0}
          />
          <AskCard key={`${date}:${dayRevision}`} date={date} />
          <MealList meals={meals} onDelete={deleteMeal} />
          <AppFooter showFlowLink />
        </Content>
      </Column>

      {!isDesktop && composer}

      {draft && !sheetMonth && (
        <ConfirmSheet
          mealType={mealType}
          items={draft.items}
          saving={busy === "save"}
          onQuantity={setQuantity}
          onGrams={setGrams}
          onRemove={removeItem}
          onConfirm={confirm}
          onClose={closeSheet}
        />
      )}

      {sheetMonth && (
        <CalendarSheet
          mealRevision={mealRevision}
          month={sheetMonth}
          selectedDate={date}
          recordedDays={recordedDays.get(sheetMonth)}
          onMonthChange={setCalendarMonth}
          onSelect={(day) => {
            selectDate(day);
            closeCalendar();
          }}
          onClose={closeCalendar}
        />
      )}

      {toast && <Toast role="status">{toast}</Toast>}
    </Page>
  );
}

const Page = styled.div`
  max-width: ${MAX_WIDTH}px;
  margin: 0 auto;
  min-height: 100dvh;
  padding-bottom: calc(150px + env(safe-area-inset-bottom));

  ${DESKTOP_MEDIA} {
    display: grid;
    grid-template-columns: ${PANEL_WIDTH}px ${MAX_WIDTH}px;
    gap: ${COLUMN_GAP}px;
    align-items: start;
    max-width: ${PANEL_WIDTH + COLUMN_GAP + MAX_WIDTH}px;
    padding-top: ${HEADER_TOP}px;
    padding-bottom: 40px;
  }
`;

const CalendarPanel = styled.aside`
  grid-column: 1;
  grid-row: 1;
  position: sticky;
  top: ${HEADER_TOP}px;
  padding: 20px;
  border-radius: ${radius.lg}px;
  background: ${color.white};
`;

const Column = styled.div`
  min-width: 0;
  grid-column: 2;
  grid-row: 1;
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: ${HEADER_TOP}px 12px 16px;

  ${DESKTOP_MEDIA} {
    padding-top: 0;
  }
`;

const NavButton = styled.button`
  flex-shrink: 0;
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

const CalendarButton = styled(NavButton)`
  display: grid;
  place-items: center;
`;

const Title = styled.button`
  flex: 1;
  text-align: left;
  padding: 0 4px;

  h1 {
    margin: 0;
    font-size: 26px;
    font-weight: 700;
  }
  span {
    font-size: 14px;
    color: ${color.grey500};
  }
`;

const Content = styled.main`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0 16px;
`;

const Composer = styled.form`
  position: fixed;
  left: 50%;
  bottom: 0;
  z-index: 10;
  transform: translateX(-50%);
  width: 100%;
  max-width: ${MAX_WIDTH}px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: ${color.white};
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.06);

  ${DESKTOP_MEDIA} {
    position: static;
    z-index: auto;
    transform: none;
    padding: 24px 20px;
    border-radius: ${radius.lg}px;
    box-shadow: none;
  }
`;

const Chips = styled.div`
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
`;

const InputRow = styled.div`
  display: flex;
  gap: 8px;
`;

const Toast = styled.div`
  position: fixed;
  left: 50%;
  bottom: calc(160px + env(safe-area-inset-bottom));
  z-index: 30;
  transform: translateX(-50%);
  max-width: calc(${MAX_WIDTH}px - 40px);
  padding: 12px 18px;
  border-radius: 14px;
  background: rgba(25, 31, 40, 0.92);
  color: ${color.white};
  font-size: 15px;
  white-space: nowrap;

  ${DESKTOP_MEDIA} {
    left: ${DESKTOP_CONTENT_CENTER};
    bottom: 32px;
  }
`;
