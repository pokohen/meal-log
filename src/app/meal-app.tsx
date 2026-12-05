"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { DAILY_GOALS, LABELS, itemNutrients, sumNutrients } from "@/lib/nutrition";
import { MEAL_TYPES, NUTRIENTS, type Meal, type MealItem, type Nutrients } from "@/lib/types";

function localDate(offsetDays = 0, from?: string) {
  const d = from ? new Date(`${from}T00:00:00`) : new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function guessMealType(): (typeof MEAL_TYPES)[number] {
  const h = new Date().getHours();
  if (h < 10) return "아침";
  if (h < 15) return "점심";
  if (h < 21) return "저녁";
  return "간식";
}

export default function MealApp() {
  const [date, setDate] = useState(() => localDate());
  const [meals, setMeals] = useState<Meal[]>([]);
  const [mealType, setMealType] = useState(guessMealType);
  const [text, setText] = useState("");
  const [items, setItems] = useState<MealItem[] | null>(null);
  const [parsedFrom, setParsedFrom] = useState("");
  const [busy, setBusy] = useState<"parse" | "save" | null>(null);
  const [error, setError] = useState("");
  const [savedFoods, setSavedFoods] = useState<Set<string>>(new Set());

  const loadMeals = useCallback(
    (d: string) =>
      fetch(`/api/meals?date=${d}`)
        .then((r) => r.json())
        .then((data: { meals?: Meal[] }) => setMeals(data.meals ?? [])),
    [],
  );

  useEffect(() => {
    loadMeals(date);
  }, [date, loadMeals]);

  const dayTotal = useMemo(() => sumNutrients(meals), [meals]);
  const previewTotal = useMemo(
    () => (items ? sumNutrients(items.map(itemNutrients)) : null),
    [items],
  );

  async function parse(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy("parse");
    setError("");
    const res = await fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const data = await res.json();
    setBusy(null);
    if (!res.ok) return setError(data.error ?? "파싱 실패");
    setItems(data.items);
    setParsedFrom(text);
    setSavedFoods(new Set());
  }

  function updateItem(i: number, patch: Partial<Pick<MealItem, "quantity" | "grams">>) {
    setItems((prev) =>
      prev!.map((it, idx) => {
        if (idx !== i) return it;
        // 수량을 바꾸면 중량도 같은 비율로 바꾼다.
        if (patch.quantity !== undefined && it.quantity > 0) {
          return { ...it, quantity: patch.quantity, grams: Math.round((it.grams / it.quantity) * patch.quantity * 10) / 10 };
        }
        return { ...it, ...patch };
      }),
    );
  }

  async function saveFood(it: MealItem) {
    const res = await fetch("/api/foods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: it.name,
        unit: it.unit,
        gramsPerUnit: Math.round((it.grams / it.quantity) * 10) / 10,
        per100g: it.per100g,
      }),
    });
    if (res.ok) setSavedFoods((s) => new Set(s).add(it.name));
  }

  async function saveMeal() {
    if (!items?.length) return;
    setBusy("save");
    const res = await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eatenOn: date, mealType, rawInput: parsedFrom, items }),
    });
    setBusy(null);
    if (!res.ok) return setError((await res.json()).error ?? "저장 실패");
    setItems(null);
    setText("");
    loadMeals(date);
  }

  async function deleteMeal(id: number) {
    await fetch(`/api/meals/${id}`, { method: "DELETE" });
    loadMeals(date);
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-4 pb-16 sm:p-6">
      {/* 날짜 */}
      <header className="flex items-center justify-between">
        <button onClick={() => setDate((d) => localDate(-1, d))} className="px-3 py-1 text-xl" aria-label="이전 날">
          ‹
        </button>
        <input
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="bg-transparent text-lg font-semibold"
        />
        <button onClick={() => setDate((d) => localDate(1, d))} className="px-3 py-1 text-xl" aria-label="다음 날">
          ›
        </button>
      </header>

      {/* 하루 합계 */}
      <section className="grid grid-cols-1 gap-2 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
        {NUTRIENTS.map((k) => (
          <GoalBar key={k} k={k} value={dayTotal[k]} />
        ))}
      </section>

      {/* 입력 */}
      <form onSubmit={parse} className="flex flex-col gap-3">
        <div className="flex gap-2">
          {MEAL_TYPES.map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setMealType(t)}
              className={`rounded-full px-3 py-1 text-sm ${
                mealType === t ? "bg-emerald-600 text-white" : "bg-zinc-100 dark:bg-zinc-800"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="간장1 특란5 버터1 밥1"
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button
            disabled={busy !== null || !text.trim()}
            className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            {busy === "parse" ? "분석 중…" : "분석"}
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>

      {/* 파싱 결과 확인 */}
      {items && previewTotal && (
        <section className="flex flex-col gap-3 rounded-xl border border-emerald-300 p-4 dark:border-emerald-800">
          <h2 className="font-semibold">확인 후 저장하세요</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-zinc-500">
                <tr>
                  <th className="py-1">음식</th>
                  <th>수량</th>
                  <th>중량(g)</th>
                  <th className="text-right">kcal</th>
                  <th className="text-right">탄/단/지</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => {
                  const n = itemNutrients(it);
                  return (
                    <tr key={i} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="py-2">
                        {it.name}
                        <span
                          className={`ml-1 rounded px-1 text-xs ${
                            it.source === "dict"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-200"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-200"
                          }`}
                        >
                          {it.source === "dict" ? "사전" : "AI 추정"}
                        </span>
                      </td>
                      <td>
                        <NumInput value={it.quantity} onChange={(v) => updateItem(i, { quantity: v })} />
                        <span className="ml-1 text-zinc-500">{it.unit}</span>
                      </td>
                      <td>
                        <NumInput value={it.grams} onChange={(v) => updateItem(i, { grams: v })} />
                      </td>
                      <td className="text-right">{n.kcal}</td>
                      <td className="text-right text-zinc-500">
                        {n.carbs}/{n.protein}/{n.fat}
                      </td>
                      <td className="whitespace-nowrap pl-2 text-right">
                        {it.source === "ai" &&
                          (savedFoods.has(it.name) ? (
                            <span className="text-xs text-emerald-600">저장됨</span>
                          ) : (
                            <button onClick={() => saveFood(it)} className="text-xs text-emerald-700 underline">
                              사전에 저장
                            </button>
                          ))}
                        <button
                          onClick={() => setItems((p) => p!.filter((_, idx) => idx !== i))}
                          className="ml-2 text-zinc-400"
                          aria-label="삭제"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-sm">
            합계 <b>{previewTotal.kcal} kcal</b> · 탄 {previewTotal.carbs}g · 단 {previewTotal.protein}g · 지{" "}
            {previewTotal.fat}g · 나트륨 {previewTotal.sodium}mg
          </p>
          <div className="flex gap-2">
            <button
              onClick={saveMeal}
              disabled={busy !== null || !items.length}
              className="flex-1 rounded-lg bg-emerald-600 py-2 font-medium text-white disabled:opacity-50"
            >
              {busy === "save" ? "저장 중…" : `${mealType}으로 저장`}
            </button>
            <button onClick={() => setItems(null)} className="rounded-lg border px-4 py-2 dark:border-zinc-700">
              취소
            </button>
          </div>
        </section>
      )}

      {/* 기록 목록 */}
      <section className="flex flex-col gap-2">
        {meals.length === 0 && <p className="text-center text-sm text-zinc-500">이 날의 기록이 없어요.</p>}
        {meals.map((m) => (
          <details key={m.id} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <summary className="flex cursor-pointer items-center gap-2">
              <span className="rounded bg-zinc-100 px-2 text-sm dark:bg-zinc-800">{m.meal_type}</span>
              <span className="flex-1 truncate">{m.raw_input}</span>
              <span className="font-semibold">{m.kcal} kcal</span>
            </summary>
            <ul className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              {m.items.map((it, i) => (
                <li key={i}>
                  {it.name} {it.quantity}
                  {it.unit} ({it.grams}g) · {itemNutrients(it).kcal} kcal
                </li>
              ))}
            </ul>
            <button onClick={() => deleteMeal(m.id)} className="mt-2 text-xs text-red-600">
              기록 삭제
            </button>
          </details>
        ))}
      </section>
    </main>
  );
}

function GoalBar({ k, value }: { k: keyof Nutrients; value: number }) {
  const goal = DAILY_GOALS[k];
  const pct = Math.min(100, (value / goal) * 100);
  const over = value > goal;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-16 shrink-0 text-zinc-500">{LABELS[k].name}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className={`h-full ${over ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-32 shrink-0 text-right tabular-nums">
        {Math.round(value)} / {goal} {LABELS[k].unit}
      </span>
    </div>
  );
}

function NumInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  // 입력 중에는 자유롭게 두고, 포커스가 빠질 때 반영한다.
  const commit = (raw: string) => {
    const v = Number(raw);
    if (Number.isFinite(v) && v > 0 && v !== value) onChange(v);
  };
  return (
    <input
      key={value}
      type="number"
      step="any"
      min={0}
      inputMode="decimal"
      defaultValue={value}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="w-16 rounded border border-zinc-300 px-1 py-0.5 dark:border-zinc-700 dark:bg-zinc-900"
    />
  );
}
