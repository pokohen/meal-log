import { useState } from "react";
import styled from "@emotion/styled";
import { api } from "../lib/api";
import { youtubeVideoId } from "../lib/youtube";
import { color, radius } from "../styles/theme";
import { Badge, Button, Card } from "./ui";

type Recommendation = {
  message: string;
  exercises: { name: string; minutes: number; kcal: number; intensity: "가볍게" | "보통" | "힘차게" }[];
  videos: { title: string; url: string; channel: string | null }[];
};

type State =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "result"; result: Recommendation };

export function ExerciseCard({ date, kcal }: { date: string; kcal: number }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const loading = state.status === "loading";

  async function requestRecommendation() {
    if (loading || kcal === 0) return;
    setState({ status: "loading" });
    try {
      const result = await api<Recommendation>("/api/exercise", { body: { date } });
      setState({ status: "result", result });
    } catch {
      setState({ status: "error", message: "운동 추천을 불러오지 못했어요. 다시 시도해 주세요." });
    }
  }

  return (
    <ExerciseSection>
      <h2>오늘 칼로리에 맞는 운동</h2>
      <div aria-live="polite">
        {loading && <p>운동과 영상을 찾고 있어요… (최대 30초 정도 걸려요)</p>}
        {state.status === "idle" && (
          <p>{kcal === 0 ? "먼저 식사를 기록해 보세요" : "먹은 칼로리에 맞는 운동과 따라 할 영상을 찾아드려요."}</p>
        )}
        {state.status === "error" && <p>{state.message}</p>}
      </div>
      {state.status === "result" ? (
        <>
          <p>{state.result.message}</p>
          <Exercises>
            {state.result.exercises.map((exercise, i) => (
              <li key={i}>
                <strong>{exercise.name}</strong>
                <Badge $tone="blue">{exercise.intensity}</Badge>
                <span>{exercise.minutes}분 · 약 {exercise.kcal.toLocaleString("ko-KR")} kcal</span>
              </li>
            ))}
          </Exercises>
          <Videos videos={state.result.videos} />
          <Retry type="button" onClick={requestRecommendation}>다시 추천</Retry>
        </>
      ) : (
        <Button type="button" $variant="secondary" $size="md" disabled={loading || kcal === 0} onClick={requestRecommendation}>
          {state.status === "error" ? "다시 시도" : "운동 추천받기"}
        </Button>
      )}
    </ExerciseSection>
  );
}

function Videos({ videos }: { videos: Recommendation["videos"] }) {
  const links = videos.flatMap((video) => {
    const id = youtubeVideoId(video.url);
    return id ? [{ ...video, id }] : [];
  });
  if (links.length === 0) return <small>영상을 찾지 못했어요</small>;

  return (
    <VideoList>
      {links.map(({ id, title, url, channel }, i) => (
        <VideoLink key={`${id}-${i}`} href={url} target="_blank" rel="noopener noreferrer">
          <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} loading="lazy" alt={title} width={112} height={63} />
          <span>
            <strong>{title}</strong>
            {channel && <small>{channel}</small>}
          </span>
        </VideoLink>
      ))}
    </VideoList>
  );
}

const ExerciseSection = styled(Card)`
  h2 {
    margin: 0;
    font-size: 19px;
  }

  p {
    margin: 8px 0 14px;
    font-size: 14px;
    color: ${color.grey700};
  }

  small {
    font-size: 13px;
    color: ${color.grey600};
  }
`;

const Exercises = styled.ul`
  display: grid;
  gap: 8px;
  padding: 0;
  margin: 0 0 16px;
  list-style: none;

  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    font-size: 14px;
  }

  li > span:last-child {
    margin-left: auto;
    color: ${color.grey600};
  }
`;

const VideoList = styled.div`
  display: grid;
  gap: 8px;
`;

const VideoLink = styled.a`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: ${radius.md}px;
  background: ${color.grey50};
  color: ${color.grey800};
  text-decoration: none;
  font-size: 14px;

  img {
    flex-shrink: 0;
    border-radius: ${radius.sm}px;
    object-fit: cover;
  }

  small {
    display: block;
    margin-top: 4px;
  }
`;

const Retry = styled.button`
  display: block;
  margin-top: 10px;
  padding: 6px 0;
  color: ${color.blue600};
  font-size: 14px;
  font-weight: 600;
`;
