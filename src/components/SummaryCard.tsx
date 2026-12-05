import styled from "@emotion/styled";
import { DAILY_GOALS, LABELS } from "../lib/nutrition";
import type { Nutrients } from "../lib/types";
import { color } from "../styles/theme";
import { Card, ProgressBar } from "./ui";

const fmt = (n: number) => Math.round(n).toLocaleString("ko-KR");
const MACROS = ["carbs", "protein", "fat", "sodium"] as const;

export function SummaryCard({ total }: { total: Nutrients }) {
  const goal = DAILY_GOALS.kcal;
  const left = goal - total.kcal;
  const over = left < 0;

  return (
    <Card>
      <Label>먹은 칼로리</Label>
      <Kcal>
        {fmt(total.kcal)}
        <small> kcal</small>
      </Kcal>
      <Hint $over={over}>
        {over ? `목표보다 ${fmt(-left)}kcal 더 먹었어요` : `목표까지 ${fmt(left)}kcal 남았어요`}
      </Hint>
      <ProgressBar $value={total.kcal / goal} $over={over} $height={10} />

      <Grid>
        {MACROS.map((k) => {
          const v = total[k];
          const g = DAILY_GOALS[k];
          return (
            <Macro key={k}>
              <MacroLabel>{LABELS[k].name}</MacroLabel>
              <MacroValue>
                {fmt(v)}
                <span>
                  /{fmt(g)}
                  {LABELS[k].unit}
                </span>
              </MacroValue>
              <ProgressBar $value={v / g} $over={v > g} $height={4} />
            </Macro>
          );
        })}
      </Grid>
    </Card>
  );
}

const Label = styled.p`
  margin: 0;
  font-size: 15px;
  color: ${color.grey600};
`;

const Kcal = styled.p`
  margin: 4px 0 0;
  font-size: 34px;
  font-weight: 700;
  letter-spacing: -0.5px;
  font-variant-numeric: tabular-nums;

  small {
    font-size: 20px;
    font-weight: 600;
    color: ${color.grey700};
  }
`;

const Hint = styled.p<{ $over: boolean }>`
  margin: 4px 0 16px;
  font-size: 15px;
  font-weight: 500;
  color: ${(p) => (p.$over ? color.red500 : color.blue500)};
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px 16px;
  margin-top: 28px;
`;

const Macro = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const MacroLabel = styled.span`
  font-size: 13px;
  color: ${color.grey600};
`;

const MacroValue = styled.span`
  font-size: 17px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;

  span {
    margin-left: 2px;
    font-size: 13px;
    font-weight: 400;
    color: ${color.grey500};
  }
`;
