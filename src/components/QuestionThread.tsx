import { useLayoutEffect, useRef, useState } from "react";
import styled from "@emotion/styled";
import type { ParseAnswer, ParseQuestion } from "../lib/types";
import { color, radius } from "../styles/theme";
import { Button, Chip, Dots, TextField } from "./ui";

export type QuestionTurn = { question: ParseQuestion; reply?: string };
type AnswerHandler = (answer: ParseAnswer, label: string) => void;

type Props = {
  turns: QuestionTurn[];
  onAnswer: AnswerHandler;
  onCancel: () => void;
};

export function QuestionThread({ turns, onAnswer, onCancel }: Props) {
  const log = useRef<HTMLDivElement>(null);
  const waiting = turns.at(-1)?.reply !== undefined;

  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);

  return (
    <Thread>
      <Cancel type="button" onClick={onCancel}>취소</Cancel>
      <Log ref={log} role="log" aria-live="polite" aria-label="브랜드 확인">
        {turns.map(({ question, reply }) => (
          <Turn key={question.itemIndex}>
            <Bubble>
              {question.prompt}
              {reply === undefined && <Choices options={question.options} onAnswer={onAnswer} />}
            </Bubble>
            {reply !== undefined && <Reply>{reply}</Reply>}
          </Turn>
        ))}
        {waiting && <Bubble><Dots /></Bubble>}
      </Log>
    </Thread>
  );
}

function Choices({ options, onAnswer }: { options: ParseQuestion["options"]; onAnswer: AnswerHandler }) {
  const [custom, setCustom] = useState(false);
  const [text, setText] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const brand = text.trim();

  useLayoutEffect(() => {
    if (custom) field.current?.focus();
  }, [custom]);

  function submitBrand() {
    if (brand) onAnswer({ type: "brand", brand }, brand);
  }

  return (
    <Options>
      {options.map((option) => (
        <Option key={option.answer.type === "candidate" ? option.answer.id : option.answer.type}>
          {option.needsText && custom ? (
            <BrandEntry>
              <BrandField
                ref={field}
                aria-label="브랜드 이름"
                placeholder="브랜드 이름"
                maxLength={40}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                  e.preventDefault();
                  submitBrand();
                }}
              />
              <BrandButton type="button" onClick={submitBrand} disabled={!brand}>확인</BrandButton>
            </BrandEntry>
          ) : (
            <OptionChip
              type="button"
              $active={false}
              onClick={() => option.needsText ? setCustom(true) : onAnswer(option.answer, option.label)}
            >
              {option.label}
            </OptionChip>
          )}
        </Option>
      ))}
    </Options>
  );
}

const Thread = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 40dvh;
  margin-top: 8px;
`;

const Cancel = styled.button`
  align-self: flex-end;
  padding: 4px 6px;
  font-size: 13px;
  color: ${color.grey600};
`;

const Log = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  overscroll-behavior: contain;
`;

const Turn = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Bubble = styled.div`
  align-self: flex-start;
  max-width: 100%;
  padding: 10px 12px;
  border-radius: ${radius.md}px;
  background: ${color.grey100};
  font-size: 15px;
  overflow-wrap: anywhere;
`;

const Reply = styled(Bubble)`
  align-self: flex-end;
  background: ${color.blue500};
  color: ${color.white};
`;

const Options = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
`;

const Option = styled.div`
  max-width: 100%;
`;

const OptionChip = styled(Chip)`
  max-width: 100%;
  height: auto;
  min-height: 34px;
  border: 1px solid ${color.grey300};
  text-align: left;

  &:active {
    background: ${color.grey800};
    color: ${color.white};
  }
`;

const BrandEntry = styled.div`
  display: flex;
  gap: 6px;
`;

const BrandField = styled(TextField)`
  height: 34px;
  max-width: 160px;
  padding: 0 8px;
  background: ${color.white};
  font-size: 14px;
`;

const BrandButton = styled(Button)`
  height: 34px;
  padding: 0 10px;
  font-size: 14px;
`;
