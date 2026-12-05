import { useState } from "react";
import styled from "@emotion/styled";
import { itemNutrients } from "../lib/nutrition";
import { MEAL_EMOJI, MEAL_TYPES, type Meal } from "../lib/types";
import { color } from "../styles/theme";
import { Card } from "./ui";


export function MealList({ meals, onDelete }: { meals: Meal[]; onDelete: (id: number) => void }) {
  const [openId, setOpenId] = useState<number | null>(null);

  if (meals.length === 0) {
    return (
      <Card>
        <Empty>
          <span>🥗</span>
          <strong>아직 기록이 없어요</strong>
          <p>아래에 먹은 음식을 적어 보세요.</p>
        </Empty>
      </Card>
    );
  }

  const sorted = [...meals].sort(
    (a, b) => MEAL_TYPES.indexOf(a.meal_type as never) - MEAL_TYPES.indexOf(b.meal_type as never),
  );

  return (
    <Card style={{ padding: "20px 0 8px" }}>
      <SectionTitle>먹은 음식</SectionTitle>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {sorted.map((m) => {
          const open = openId === m.id;
          return (
            <li key={m.id}>
              <Row onClick={() => setOpenId(open ? null : m.id)} aria-expanded={open}>
                <Icon>{MEAL_EMOJI[m.meal_type] ?? "🍽️"}</Icon>
                <Text>
                  <strong>{m.raw_input}</strong>
                  <span>
                    {m.meal_type} · 음식 {m.items.length}개
                  </span>
                </Text>
                <Kcal>{Math.round(m.kcal).toLocaleString("ko-KR")}kcal</Kcal>
              </Row>
              {open && (
                <Detail>
                  {m.items.map((it, i) => (
                    <DetailRow key={i}>
                      <span>
                        {it.name} {it.quantity}
                        {it.unit}
                        <em>{it.grams}g</em>
                      </span>
                      <span>{Math.round(itemNutrients(it).kcal)}kcal</span>
                    </DetailRow>
                  ))}
                  <DetailRow>
                    <span>
                      탄 {m.carbs}g · 단 {m.protein}g · 지 {m.fat}g · 나트륨 {Math.round(m.sodium)}mg
                    </span>
                  </DetailRow>
                  <DeleteButton onClick={() => onDelete(m.id)}>기록 삭제</DeleteButton>
                </Detail>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const SectionTitle = styled.h2`
  margin: 0 20px 8px;
  font-size: 17px;
  font-weight: 700;
`;

const Row = styled.button`
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 12px 20px;
  text-align: left;
  transition: background 0.15s;

  &:active {
    background: ${color.grey50};
  }
`;

const Icon = styled.span`
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: ${color.grey100};
  font-size: 22px;
`;

const Text = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-size: 16px;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  span {
    font-size: 13px;
    color: ${color.grey500};
  }
`;

const Kcal = styled.span`
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
`;

const Detail = styled.div`
  margin: 0 20px 12px 78px;
  padding: 12px 14px;
  border-radius: 12px;
  background: ${color.grey50};
`;

const DetailRow = styled.div`
  display: flex;
  justify-content: space-between;
  padding: 3px 0;
  font-size: 14px;
  color: ${color.grey700};

  em {
    margin-left: 6px;
    font-style: normal;
    color: ${color.grey500};
  }
`;

const DeleteButton = styled.button`
  margin-top: 8px;
  font-size: 13px;
  color: ${color.red500};
`;

const Empty = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 16px 0;
  text-align: center;

  span {
    font-size: 40px;
    margin-bottom: 8px;
  }
  strong {
    font-size: 17px;
  }
  p {
    margin: 0;
    font-size: 14px;
    color: ${color.grey500};
  }
`;
