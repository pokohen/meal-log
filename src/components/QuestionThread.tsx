import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styled from "@emotion/styled";
import type { ParseAnswer, ParseQuestion } from "../lib/types";
import { color, radius } from "../styles/theme";
import { Button, Chip, TextField } from "./ui";

export type QuestionTurn = { question: ParseQuestion; reply?: string };
type AnswerHandler = (answer: ParseAnswer, label: string) => void;

type Props = {
  turns: QuestionTurn[];
  progress: ReactNode;
  onAnswer: AnswerHandler;
  onCancel: () => void;
};

export function QuestionThread({ turns, progress, onAnswer, onCancel }: Props) {
  const log = useRef<HTMLDivElement>(null);
  const waiting = turns.at(-1)?.reply !== undefined;

  useLayoutEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);

  return (
    <Thread>
      <Cancel type="button" onClick={onCancel}>취소</Cancel>
      <Log ref={log} role="log" aria-live="polite" aria-label="음식 확인">
        {turns.map(({ question, reply }, index) => (
          <Turn key={index}>
            <Bubble>
              {question.prompt}
              {reply === undefined && <Choices options={question.options} onAnswer={onAnswer} />}
            </Bubble>
            {reply !== undefined && <Reply>{reply}</Reply>}
          </Turn>
        ))}
      </Log>
      {waiting && progress}
    </Thread>
  );
}

function Choices({ options, onAnswer }: { options: ParseQuestion["options"]; onAnswer: AnswerHandler }) {
  const [custom, setCustom] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const brand = text.trim();

  useLayoutEffect(() => {
    if (custom) field.current?.focus();
  }, [custom]);

  function submit(unit?: string) {
    if (unit !== undefined) {
      const value = Number(text);
      if (!Number.isFinite(value) || value < 0.5 || value > 20) {
        setError("0.5부터 20까지 입력해 주세요.");
        return;
      }
      onAnswer({ type: "quantity", value }, `${value}${unit}`);
      return;
    }
    if (brand) onAnswer({ type: "brand", brand }, brand);
  }

  return (
    <Options>
      {options.map((option, index) => {
        const unit = "unit" in option ? option.unit : undefined;
        const numeric = unit !== undefined;
        return (
          <Option key={index}>
            {option.needsText && custom ? (
              <>
                <CustomEntry>
                  <CustomField
                    ref={field}
                    aria-label={numeric ? "수량" : "브랜드 이름"}
                    aria-invalid={error ? true : undefined}
                    placeholder={numeric ? unit : "브랜드 이름"}
                    type={numeric ? "number" : "text"}
                    inputMode={numeric ? "decimal" : undefined}
                    step={numeric ? 0.5 : undefined}
                    min={numeric ? 0.5 : undefined}
                    max={numeric ? 20 : undefined}
                    maxLength={numeric ? undefined : 40}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setError("");
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      submit(unit);
                    }}
                  />
                  <CustomButton type="button" onClick={() => submit(unit)} disabled={!numeric && !brand}>확인</CustomButton>
                </CustomEntry>
                {error && <InputError role="alert">{error}</InputError>}
              </>
            ) : (
              <OptionChip
                type="button"
                $active={!option.needsText && option.isDefault === true}
                onClick={() => option.needsText ? setCustom(true) : onAnswer(option.answer, option.label)}
              >
                {option.label}
              </OptionChip>
            )}
          </Option>
        );
      })}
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
  border: 1px solid ${(p) => (p.$active ? color.blue600 : color.grey300)};
  background: ${(p) => (p.$active ? color.blue600 : color.grey100)};
  text-align: left;

  &:active {
    background: ${color.grey800};
    color: ${color.white};
  }
`;

const CustomEntry = styled.div`
  display: flex;
  gap: 6px;
`;

const CustomField = styled(TextField)`
  height: 34px;
  max-width: 160px;
  padding: 0 8px;
  background: ${color.white};
  font-size: 14px;

  &[type="number"] {
    width: 84px;
  }
`;

const CustomButton = styled(Button)`
  height: 34px;
  padding: 0 10px;
  font-size: 14px;
`;

const InputError = styled.div`
  margin-top: 4px;
  font-size: 13px;
`;
