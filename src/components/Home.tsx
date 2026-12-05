import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled from "@emotion/styled";
import { api } from "../lib/api";
import { dateSubtitle, dateTitle, monthKey, shiftKey, todayKey } from "../lib/date";
import { sumNutrients } from "../lib/nutrition";
import { MEAL_EMOJI, MEAL_TYPES, type Meal, type MealItem } from "../lib/types";
import { color, MAX_WIDTH } from "../styles/theme";
import { CalendarSheet } from "./CalendarSheet";
import { ConfirmSheet } from "./ConfirmSheet";
import { MealList } from "./MealList";
import { SummaryCard } from "./SummaryCard";
import { Button, Dots, TextField } from "./ui";

type MealType = (typeof MEAL_TYPES)[number];
const EMPTY_MEALS: Meal[] = [];

function guessMealType(): MealType {
  const h = new Date().getHours();
  if (h < 10) return "아침";
  if (h < 15) return "점심";
  if (h < 21) return "저녁";
  return "간식";
}

export function Home() {
  const [date, setDate] = useState(todayKey);
  const [mealResult, setMealResult] = useState<{ date: string; meals: Meal[] }>();
  const [mealRevision, setMealRevision] = useState(0);
  const meals = mealResult?.date === date ? mealResult.meals : EMPTY_MEALS;
  const [mealType, setMealType] = useState<MealType>(guessMealType);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<{ raw: string; items: MealItem[] } | null>(null);
  const [busy, setBusy] = useState<"parse" | "save" | null>(null);
  const [toast, setToast] = useState("");
  const [savedFoods, setSavedFoods] = useState<Set<string>>(new Set());
  const [calendarMonth, setCalendarMonth] = useState<string | null>(null);
  const [recordedDays, setRecordedDays] = useState(() => new Map<string, Set<string>>());
  const monthRequests = useRef(new Map<string, symbol>());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? "" : t)), 2500);
  }, []);

  useEffect(() => {
    let active = true;
    api<{ meals: Meal[] }>(`/api/meals?date=${date}`)
      .then((r) => {
        if (active) setMealResult({ date, meals: r.meals });
      })
      .catch((e: Error) => {
        if (active) showToast(e.message);
      });
    return () => {
      active = false;
    };
  }, [date, mealRevision, showToast]);

  useEffect(() => {
    if (!calendarMonth || recordedDays.has(calendarMonth) || monthRequests.current.has(calendarMonth)) return;

    const requests = monthRequests.current;
    const request = Symbol();
    requests.set(calendarMonth, request);
    api<{ days: string[] }>(`/api/meals?month=${calendarMonth}`)
      .then(({ days }) => {
        if (requests.get(calendarMonth) !== request) return;
        setRecordedDays((cache) => new Map(cache).set(calendarMonth, new Set(days)));
      })
      .catch((e: Error) => {
        if (requests.get(calendarMonth) === request) showToast(e.message);
      })
      .finally(() => {
        if (requests.get(calendarMonth) === request) requests.delete(calendarMonth);
      });
  }, [calendarMonth, recordedDays, showToast]);

  function refreshMeals(affectedDate: string) {
    const month = monthKey(affectedDate);
    monthRequests.current.delete(month);
    setRecordedDays((cache) => {
      const next = new Map(cache);
      next.delete(month);
      return next;
    });
    setMealRevision((revision) => revision + 1);
  }

  const total = useMemo(() => sumNutrients(meals), [meals]);
  const isToday = date === todayKey();

  async function analyze(e: React.FormEvent) {
    e.preventDefault();
    const raw = text.trim();
    if (!raw || busy) return;
    setBusy("parse");
    try {
      const { items } = await api<{ items: MealItem[] }>("/api/parse", { body: { text: raw } });
      if (items.length === 0) showToast("음식을 찾지 못했어요. 다르게 적어 볼까요?");
      else {
        setDraft({ raw, items });
        setSavedFoods(new Set());
      }
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(null);
    }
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

  async function saveFood(it: MealItem) {
    try {
      await api("/api/foods", {
        body: {
          name: it.name,
          unit: it.unit,
          gramsPerUnit: Math.round((it.grams / it.quantity) * 10) / 10,
          per100g: it.per100g,
        },
      });
      setSavedFoods((s) => new Set(s).add(it.name));
    } catch (err) {
      showToast((err as Error).message);
    }
  }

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

  return (
    <Page>
      <Header inert={calendarMonth !== null}>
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
        <NavButton aria-label="이전 날" onClick={() => setDate((d) => shiftKey(d, -1))}>
          ‹
        </NavButton>
        <TitleButton aria-haspopup="dialog" onClick={openCalendar}>
          <h1>{dateTitle(date)}</h1>
          <span>{dateSubtitle(date)}</span>
        </TitleButton>
        <NavButton aria-label="다음 날" disabled={isToday} onClick={() => setDate((d) => shiftKey(d, 1))}>
          ›
        </NavButton>
      </Header>

      <Content inert={calendarMonth !== null}>
        <SummaryCard total={total} />
        <MealList meals={meals} onDelete={deleteMeal} />
      </Content>

      <Composer inert={calendarMonth !== null} onSubmit={analyze}>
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
            placeholder="간장1 특란5 버터1 밥1"
            enterKeyHint="send"
            disabled={busy === "parse"}
          />
          <Button type="submit" $size="md" disabled={busy !== null || !text.trim()} style={{ width: 76 }}>
            {busy === "parse" ? <Dots /> : "분석"}
          </Button>
        </InputRow>
      </Composer>

      {draft && !calendarMonth && (
        <ConfirmSheet
          mealType={mealType}
          items={draft.items}
          savedFoods={savedFoods}
          saving={busy === "save"}
          onQuantity={setQuantity}
          onGrams={setGrams}
          onRemove={removeItem}
          onSaveFood={saveFood}
          onConfirm={confirm}
          onClose={closeSheet}
        />
      )}

      {calendarMonth && (
        <CalendarSheet
          month={calendarMonth}
          selectedDate={date}
          recordedDays={recordedDays.get(calendarMonth)}
          onMonthChange={setCalendarMonth}
          onSelect={(day) => {
            setDate(day);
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
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 28px 12px 16px;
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

const TitleButton = styled.button`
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
`;

const Chips = styled.div`
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
`;

const Chip = styled.button<{ $active: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  transition: background 0.15s, color 0.15s;
  background: ${(p) => (p.$active ? color.grey800 : color.grey100)};
  color: ${(p) => (p.$active ? color.white : color.grey600)};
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
`;
