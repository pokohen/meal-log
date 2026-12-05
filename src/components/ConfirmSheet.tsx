import { useEffect } from "react";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { itemNutrients, sumNutrients } from "../lib/nutrition";
import type { MealItem } from "../lib/types";
import { color, MAX_WIDTH, radius } from "../styles/theme";
import { Badge, Button, Dots } from "./ui";

type Props = {
  mealType: string;
  items: MealItem[];
  savedFoods: Set<string>;
  saving: boolean;
  onQuantity: (index: number, quantity: number) => void;
  onGrams: (index: number, grams: number) => void;
  onRemove: (index: number) => void;
  onSaveFood: (item: MealItem) => void;
  onConfirm: () => void;
  onClose: () => void;
};

const fmt = (n: number) => Math.round(n).toLocaleString("ko-KR");
const STEP = 0.5;
const SOURCE_BADGES = {
  dict: { label: "사전", tone: "blue" },
  db: { label: "저장됨", tone: "blue" },
  web: { label: "웹 검색", tone: "orange" },
  ai: { label: "AI 추정", tone: "orange" },
} as const;

function SourceBadge({ source, sourceUrl }: Pick<MealItem, "source" | "sourceUrl">) {
  const { label, tone } = SOURCE_BADGES[source];
  const badge = <Badge $tone={tone}>{label}</Badge>;
  return source === "web" && sourceUrl ? (
    <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{badge}</a>
  ) : badge;
}

export function ConfirmSheet(p: Props) {
  const total = sumNutrients(p.items.map(itemNutrients));
  const { onClose } = p;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <>
      <Dim onClick={p.onClose} />
      <Sheet role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <Handle />
        <Title id="sheet-title">이렇게 기록할까요?</Title>
        <Sub>
          {p.mealType} · <b>{fmt(total.kcal)}kcal</b> · 탄 {fmt(total.carbs)}g · 단 {fmt(total.protein)}g · 지{" "}
          {fmt(total.fat)}g
        </Sub>

        <List>
          {p.items.map((it, i) => (
            <Item key={i}>
              <ItemMain>
                <ItemName>
                  {it.name}{" "}
                  <SourceBadge source={it.source} sourceUrl={it.sourceUrl} />
                </ItemName>
                <ItemMeta>
                  <GramInput value={it.grams} onCommit={(g) => p.onGrams(i, g)} />g ·{" "}
                  <b>{fmt(itemNutrients(it).kcal)}kcal</b>
                </ItemMeta>
                <ItemActions>
                  {it.source !== "dict" &&
                    (p.savedFoods.has(it.name) ? (
                      <span style={{ color: color.blue500 }}>사전에 저장했어요</span>
                    ) : (
                      <TextButton onClick={() => p.onSaveFood(it)}>내 사전에 저장</TextButton>
                    ))}
                  <TextButton onClick={() => p.onRemove(i)}>빼기</TextButton>
                </ItemActions>
              </ItemMain>
              <Stepper>
                <button
                  aria-label={`${it.name} 줄이기`}
                  disabled={it.quantity <= STEP}
                  onClick={() => p.onQuantity(i, Math.max(STEP, round(it.quantity - STEP)))}
                >
                  −
                </button>
                <span>
                  {it.quantity}
                  <small>{it.unit}</small>
                </span>
                <button aria-label={`${it.name} 늘리기`} onClick={() => p.onQuantity(i, round(it.quantity + STEP))}>
                  +
                </button>
              </Stepper>
            </Item>
          ))}
        </List>

        <Actions>
          <Button $variant="secondary" onClick={p.onClose} style={{ flex: 1 }}>
            닫기
          </Button>
          <Button onClick={p.onConfirm} disabled={p.saving || p.items.length === 0} style={{ flex: 2 }}>
            {p.saving ? <Dots /> : "기록하기"}
          </Button>
        </Actions>
      </Sheet>
    </>
  );
}

const round = (n: number) => Math.round(n * 100) / 100;

function GramInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const commit = (raw: string) => {
    const v = Number(raw);
    if (Number.isFinite(v) && v > 0 && v !== value) onCommit(v);
  };
  return (
    <GramField
      key={value}
      type="number"
      inputMode="decimal"
      defaultValue={value}
      aria-label="중량(g)"
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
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
  transform: translate(-50%, 0);
  width: 100%;
  max-width: ${MAX_WIDTH}px;
  max-height: 85dvh;
  display: flex;
  flex-direction: column;
  padding: 8px 0 calc(12px + env(safe-area-inset-bottom));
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

const Title = styled.h2`
  margin: 0 24px;
  font-size: 22px;
  font-weight: 700;
`;

const Sub = styled.p`
  margin: 6px 24px 12px;
  font-size: 15px;
  color: ${color.grey600};

  b {
    color: ${color.blue500};
    font-weight: 600;
  }
`;

const List = styled.ul`
  flex: 1;
  overflow-y: auto;
  margin: 0;
  padding: 0 24px;
  list-style: none;
`;

const Item = styled.li`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 0;

  & + & {
    border-top: 1px solid ${color.grey100};
  }
`;

const ItemMain = styled.div`
  flex: 1;
  min-width: 0;
`;

const ItemName = styled.p`
  margin: 0;
  font-size: 17px;
  font-weight: 600;
`;

const ItemMeta = styled.p`
  margin: 4px 0 0;
  font-size: 14px;
  color: ${color.grey600};

  b {
    color: ${color.grey800};
    font-weight: 600;
  }
`;

const ItemActions = styled.div`
  display: flex;
  gap: 12px;
  margin-top: 6px;
  font-size: 13px;
`;

const TextButton = styled.button`
  font-size: 13px;
  color: ${color.grey500};
  text-decoration: underline;
  text-underline-offset: 2px;
`;

const GramField = styled.input`
  width: 48px;
  margin-right: 2px;
  padding: 2px 4px;
  border: none;
  border-radius: 6px;
  background: ${color.grey100};
  font-size: 14px;
  font-weight: 600;
  color: ${color.grey800};
  text-align: center;
  outline: none;

  &:focus {
    box-shadow: 0 0 0 2px ${color.blue500};
    background: ${color.white};
  }
`;

const Stepper = styled.div`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  border-radius: 10px;
  background: ${color.grey100};

  button {
    width: 34px;
    height: 36px;
    font-size: 18px;
    color: ${color.grey700};
  }
  button:disabled {
    color: ${color.grey300};
    cursor: default;
  }
  span {
    min-width: 44px;
    text-align: center;
    font-size: 15px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  small {
    margin-left: 1px;
    font-size: 11px;
    font-weight: 400;
    color: ${color.grey500};
  }
`;

const Actions = styled.div`
  display: flex;
  gap: 8px;
  padding: 12px 20px 0;
`;
