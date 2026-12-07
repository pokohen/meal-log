import { useState, type FormEvent } from "react";
import styled from "@emotion/styled";
import { api } from "../lib/api";
import { GUIDE_SOURCE, type AskResult } from "../lib/guide";
import { color, radius } from "../styles/theme";
import { Button, Card, Chip, ProgressBar, TextField } from "./ui";

const suggestions = ["나트륨 기준이 얼마예요?", "당류는 얼마나 먹어도 돼요?", "물은 얼마나 마셔야 해요?"];

type State =
  | { status: "idle" | "loading" | "error" }
  | { status: "result"; result: AskResult };

export function AskCard({ date }: { date: string }) {
  const [question, setQuestion] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const loading = state.status === "loading";
  const source = state.status === "result" ? state.result.source : GUIDE_SOURCE;

  async function ask(value: string) {
    if (loading || !value.trim()) return;
    setQuestion(value);
    setState({ status: "loading" });
    try {
      const result = await api<AskResult>("/api/ask", { body: { date, question: value.trim() } });
      setState({ status: "result", result });
    } catch {
      setState({ status: "error" });
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <AskSection>
      <h2>식생활지침에 물어보기</h2>
      <InputRow onSubmit={submit}>
        <TextField
          aria-label="식생활지침 질문"
          placeholder="오늘 나트륨 많이 먹었나요?"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={200}
          enterKeyHint="send"
          disabled={loading}
        />
        <Button type="submit" $size="md" $variant="secondary" disabled={loading || !question.trim()}>
          {state.status === "error" ? "다시 시도" : "질문"}
        </Button>
      </InputRow>
      <Suggestions>
        {suggestions.map((value) => (
          <Chip key={value} type="button" $active={false} disabled={loading} onClick={() => void ask(value)}>
            {value}
          </Chip>
        ))}
      </Suggestions>
      <div aria-live="polite">
        {loading && <p>식생활지침에서 근거를 찾고 있어요…</p>}
        {state.status === "error" && <p>답변을 불러오지 못했어요. 다시 시도해 주세요.</p>}
        {state.status === "result" && <Evidence result={state.result} />}
      </div>
      <Attribution>
        출처: <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
      </Attribution>
    </AskSection>
  );
}

function Evidence({ result: { answer, answered, chunks, threshold, chunkSize, chunkOverlap } }: { result: AskResult }) {
  const best = chunks[0]?.score;

  return (
    <>
      <p>{answer}</p>
      {!answered && best !== undefined && best < threshold && <p>유사도가 기준보다 낮아 답하지 않았어요</p>}
      <h3>근거 청크</h3>
      <small>기준 {threshold.toFixed(2)} · 최고 {best?.toFixed(2) ?? "—"} · 청크 {chunkSize}자, 겹침 {chunkOverlap}자</small>
      {chunks.length > 0 && (
        <Legend><Before>앞 청크와 겹침</Before> / <After>뒤 청크와 겹침</After></Legend>
      )}
      <Chunks>
        {chunks.map(({ n, chunkIndex, score, content, overlapBefore, overlapAfter }) => {
          const afterStart = content.length - overlapAfter;
          return (
            <li key={chunkIndex}>
              <strong>[{n}] 청크 #{chunkIndex} · 유사도 {score.toFixed(2)}</strong>
              <Similarity aria-hidden="true">
                <ProgressBar $value={score} $height={5} />
                <Marker style={{ left: `${threshold * 100}%` }} />
              </Similarity>
              <Passage>
                <Before>{content.slice(0, overlapBefore)}</Before>
                {content.slice(overlapBefore, afterStart)}
                <After>{content.slice(afterStart)}</After>
              </Passage>
            </li>
          );
        })}
      </Chunks>
    </>
  );
}

const AskSection = styled(Card)`
  h2 { margin: 0 0 12px; font-size: 19px; }
  h3 { margin: 14px 0 4px; font-size: 15px; }
  p { margin: 8px 0; font-size: 14px; color: ${color.grey700}; }
  small { color: ${color.grey600}; font-size: 13px; }
`;

const InputRow = styled.form`
  display: flex;
  gap: 8px;
`;

const Suggestions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0;

  button:disabled { opacity: 0.4; cursor: default; }
`;

const Before = styled.mark`
  background: ${color.blue50};
  color: inherit;
`;

const After = styled.mark`
  background: ${color.orange50};
  color: inherit;
`;

const Legend = styled.div`
  margin-top: 6px;
  font-size: 13px;
  color: ${color.grey700};
`;

const Chunks = styled.ol`
  display: grid;
  gap: 8px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;

  li {
    padding: 10px;
    border-radius: ${radius.sm}px;
    background: ${color.grey50};
    font-size: 14px;
  }
`;

const Similarity = styled.div`
  position: relative;
  margin: 8px 0;
`;

const Marker = styled.span`
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 2px;
  background: ${color.grey800};
`;

const Passage = styled.div`
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.6;
  color: ${color.grey800};
`;

const Attribution = styled.footer`
  margin-top: 12px;
  color: ${color.grey600};
  font-size: 12px;

  a {
    color: ${color.blue600};
    text-underline-offset: 2px;
  }
`;
