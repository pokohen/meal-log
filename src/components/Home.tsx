import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled from "@emotion/styled";
import { api } from "../lib/api";
import { dateSubtitle, dateTitle, shiftKey, todayKey } from "../lib/date";
import { sumNutrients } from "../lib/nutrition";
import { MEAL_EMOJI, MEAL_TYPES, type Meal, type MealItem } from "../lib/types";
import { color, MAX_WIDTH } from "../styles/theme";
import { ConfirmSheet } from "./ConfirmSheet";
import { MealList } from "./MealList";
import { SummaryCard } from "./SummaryCard";
import { Button, Dots, TextField } from "./ui";

type MealType = (typeof MEAL_TYPES)[number];

function guessMealType(): MealType {
  const h = new Date().getHours();
  if (h < 10) return "아침";
  if (h < 15) return "점심";
  if (h < 21) return "저녁";
  return "간식";
}

export function Home() {
  const [date, setDate] = useState(todayKey);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [mealType, setMealType] = useState<MealType>(guessMealType);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<{ raw: string; items: MealItem[] } | null>(null);
  const [busy, setBusy] = useState<"parse" | "save" | null>(null);
  const [toast, setToast] = useState("");
  const [savedFoods, setSavedFoods] = useState<Set<string>>(new Set());
  const dateInput = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? "" : t)), 2500);
  }, []);

  const loadMeals = useCallback(
    (d: string) =>
      api<{ meals: Meal[] }>(`/api/meals?date=${d}`)
        .then((r) => setMeals(r.meals))
        .catch((e: Error) => showToast(e.message)),
    [showToast],
  );

  useEffect(() => {
    loadMeals(date);
  }, [date, loadMeals]);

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
      loadMeals(date);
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
      loadMeals(date);
    } catch (err) {
      showToast((err as Error).message);
    }
  }

  const closeSheet = useCallback(() => setDraft(null), []);

  return (
    <Page>
      <Header>
        <NavButton aria-label="이전 날" onClick={() => setDate((d) => shiftKey(d, -1))}>
          ‹
        </NavButton>
        <TitleButton onClick={() => dateInput.current?.showPicker?.()}>
          <h1>{dateTitle(date)}</h1>
          <span>{dateSubtitle(date)}</span>
          <HiddenDate
            ref={dateInput}
            type="date"
            value={date}
            max={todayKey()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            tabIndex={-1}
            aria-hidden
          />
        </TitleButton>
        <NavButton aria-label="다음 날" disabled={isToday} onClick={() => setDate((d) => shiftKey(d, 1))}>
          ›
        </NavButton>
      </Header>

      <Content>
        <SummaryCard total={total} />
        <MealList meals={meals} onDelete={deleteMeal} />
      </Content>

      <Composer onSubmit={analyze}>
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

      {draft && (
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

const TitleButton = styled.button`
  position: relative;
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

const HiddenDate = styled.input`
  position: absolute;
  left: 0;
  bottom: 0;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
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
