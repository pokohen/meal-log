import styled from "@emotion/styled";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { color, radius } from "../styles/theme";
import { AppFooter } from "./AppFooter";
import { diagramWidth, GraphDiagram, ServiceDiagram } from "./FlowDiagrams";
import { Card } from "./ui";

const storage = [
  ["foods", "식사 기록 저장 직후, 사전 밖의 음식마다", "브랜드를 포함한 표시 이름, 단위, 단위당 중량, 100g당 영양성분"],
  ["food_items", "Claude 웹 조회 결과를 구조화한 뒤", "음식명, 브랜드, 제공량, 100g당 영양성분, 출처 URL(있는 경우), 추정 여부"],
  ["meals", "확인 화면에서 ‘기록하기’를 누를 때", "날짜, 식사 구분, 원문, 음식 항목, 영양 합계"],
  ["exercise_recs", "해당 열량 구간과 목표에 추천이 없을 때", "섭취 열량 구간, 하루 목표, 추천 운동과 영상"],
  ["guide_chunks", "식생활지침을 적재할 때", "문서 ID, 청크 번호, 본문 위치, 청크 텍스트, 임베딩"],
  ["checkpoints (checkpoint_* 포함)", "그래프 실행 중 및 브랜드·수량 질문으로 대기할 때", "요청을 이어서 실행할 수 있도록 스레드별 그래프 상태 저장"],
];

const stack = [
  "Vite + React",
  "Emotion",
  "Vercel Functions",
  "Neon Postgres",
  "pgvector · pg_trgm",
  "LangGraph.js",
  "Vercel AI SDK (gpt-oss-120b)",
  "Anthropic SDK (Claude Opus 5.5 · web search)",
];

function DiagramView({ titleId, children }: { titleId: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollId = `${titleId}-diagram`;

  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (scroll) {
      scroll.scrollLeft = expanded ? (scroll.scrollWidth - scroll.clientWidth) / 2 : 0;
    }
  }, [expanded]);

  return (
    <>
      <DiagramToggle type="button" aria-controls={scrollId} onClick={() => setExpanded(!expanded)}>
        {expanded ? "화면에 맞추기" : "크게 보기"}
      </DiagramToggle>
      <DiagramScroll id={scrollId} ref={scrollRef} data-expanded={expanded}
        role="region" aria-labelledby={titleId} tabIndex={0}>
        {children}
      </DiagramScroll>
    </>
  );
}

export function FlowPage() {
  return (
    <Page>
      <main>
        <Header>
          <a href="/">← 앱으로</a>
          <h1>식단 기록 · 서비스 흐름</h1>
        </Header>
        <Sections>
          <Card>
            <h2>개요</h2>
            <p>
              “치킨마요, 밥 반공기”처럼 한 줄로 입력하면 음식·브랜드·수량으로 나눠요.
              내 사전과 저장된 음식을 차례로 검색하고, 브랜드를 적지 않았는데 브랜드가 있는 후보가 있으면
              어느 걸 먹었는지 물어봐요.
              그래도 찾지 못한 음식은 Claude로 웹에서 검색하고, 공식 자료가 없으면 AI 추정값을 써요.
              검색이 끝나면 수량을 적지 않은 음식에 대해 몇 인분(개·공기)인지 물어보고, 기본값은 1이에요.
              식사를 기록하면 사전 밖의 음식이 자동으로 등록되어 다음부터 사전의 값으로 바로 계산해요.
            </p>
          </Card>

          <Card>
            <h2 id="graph-title">LLM 흐름도 (LangGraph)</h2>
            <DiagramView titleId="graph-title">
              <GraphDiagram />
            </DiagramView>
            <Note>
              <strong>체크포인트</strong> · 질문하고 기다리는 동안 그래프 상태를 PostgresSaver로 Neon에
              저장해 다른 서버리스 요청에서 이어서 실행해요.
            </Note>
            <Note>
              <strong>실시간 진행 표시</strong> · <code>graph.stream</code>의 <code>streamMode</code> (updates + custom)
              → NDJSON → 화면 진행 표시
            </Note>
            <Legend>
              <li><strong>split</strong> · AI Gateway의 gpt-oss-120b가 입력을 분리하고 zod 스키마에 맞춰 출력해요.</li>
              <li><strong>resolve</strong> · 내 사전의 이름·별칭을 먼저 확인하고, 저장된 음식은 글자 유사도(트라이그램)와 브랜드로 비교해요. 브랜드를 적지 않았고 기준을 충족한 브랜드 후보가 있으면 브랜드를 물어봐요.</li>
              <li><strong>askBrand</strong> · 사용자 답변으로 재개하고 애매한 항목이 더 있으면 다시 질문해요.</li>
              <li><strong>lookupOne → joinLookups</strong> · 찾지 못한 음식마다 <code>Send</code>로 병렬 웹 검색을 보내요. 의미 검색은 Qwen3 임베딩을 사용하며 질문에 검색 지시문을 붙여요. 비슷한 음식 상위 3개(코사인 유사도 0.45 이상)를 웹 조회와 추정 프롬프트에 참고 자료로 넣어요(RAG). 같은 음식과 비슷한 음식의 점수가 겹치므로 의미 검색 결과로 음식을 자동 매칭하지 않아요. 공식 자료가 없어서 추정할 때만 활용해요. Claude 조회 결과를 캐시하고, 호출이 실패하면 gpt-oss로 추정해요. 리듀서(reducer)가 결과를 입력 순번별로 합치면 <code>joinLookups</code>가 해당 음식의 검색 결과를 채워요.</li>
              <li><strong>askQuantity</strong> · 음식의 단위를 확인한 뒤, 수량을 적지 않은 항목을 입력 순서대로 물어봐요.</li>
              <li><strong>assemble</strong> · 수량과 1회 제공량으로 중량을 구한 뒤, 100g당 영양성분을 적용해요.</li>
            </Legend>
          </Card>

          <Card>
            <h2>식생활지침 질문 (문서 RAG)</h2>
            <p>문서 → 400자 청크, 80자 겹침 → Qwen3 임베딩 → <code>guide_chunks</code></p>
            <Legend>
              <li>질문에 검색 지시문을 붙여 임베딩하고 코사인 유사도 상위 3개 청크를 찾아요.</li>
              <li>최고 유사도가 기준 0.45 미만이면 답변을 생성하지 않아요. (실측: 관련 질문 0.53~0.75, 관련 없는 질문 0.26~0.37)</li>
              <li>Claude Haiku가 청크와 오늘 섭취 합계로 답하고 근거를 [n]으로 인용해요.</li>
            </Legend>
          </Card>

          <Card>
            <h2 id="service-title">서비스 흐름도</h2>
            <DiagramView titleId="service-title">
              <ServiceDiagram />
            </DiagramView>
            <Note>다음에 같은 음식이 내 사전에 일치하면 Claude 웹 검색 없이 사전의 값으로 바로 계산해요.</Note>
            <Note>
              <strong>운동 추천</strong> · <code>POST /api/exercise</code>에서 선택한 날의 열량을 합산해요.
              같은 열량 구간과 목표로 저장한 추천이 없으면 Claude 웹 검색으로 운동과 영상을 찾고
              <code>exercise_recs</code>에 저장해요.
            </Note>
            <Note>
              <strong>식생활지침 질문</strong> · <code>POST /api/ask</code>에서 선택한 날의 영양 합계를 계산하고
              지침 청크를 검색해 답변, 유사도, 출처를 반환해요.
            </Note>
          </Card>

          <Card>
            <h2>데이터 저장</h2>
            <StorageTable>
              <thead>
                <tr><th scope="col">테이블</th><th scope="col">언제 저장되나</th><th scope="col">무엇을 저장하나</th></tr>
              </thead>
              <tbody>
                {storage.map(([name, when, data]) => (
                  <tr key={name}><th scope="row">{name}</th><td>{when}</td><td>{data}</td></tr>
                ))}
              </tbody>
            </StorageTable>
          </Card>

          <Card>
            <h2>사용 기술</h2>
            <Stack>{stack.map((tech) => <li key={tech}>{tech}</li>)}</Stack>
          </Card>
        </Sections>
      </main>
      <AppFooter />
    </Page>
  );
}

const Page = styled.div`
  max-width: 880px;
  margin: 0 auto;
  padding: 28px 16px 12px;
  background: ${color.bg};
  line-height: 1.6;
`;

const Header = styled.header`
  margin-bottom: 20px;

  a {
    color: ${color.blue600};
    font-size: 14px;
    font-weight: 600;
    text-underline-offset: 3px;
  }

  h1 {
    margin: 8px 0 0;
    font-size: clamp(24px, 5vw, 34px);
    line-height: 1.35;
  }
`;

const Sections = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;

  h2 {
    margin: 0 0 12px;
    font-size: 20px;
  }

  p {
    margin: 0;
    color: ${color.grey700};
  }
`;

const DiagramToggle = styled.button`
  display: none;
  margin-bottom: 8px;
  padding: 4px 10px;
  border: 1px solid ${color.grey300};
  border-radius: ${radius.sm}px;
  background: ${color.blue50};
  color: ${color.blue600};
  font: inherit;
  font-size: 13px;
  cursor: pointer;

  @media (width < 640px) {
    display: inline-block;
  }
`;

const DiagramScroll = styled.div`
  overflow-x: auto;
  padding-bottom: 4px;

  svg {
    display: block;
    width: ${diagramWidth}px;
    height: auto;
  }

  @media (width < 640px) {
    &[data-expanded="false"] svg {
      width: 100%;
    }
  }
`;

const Note = styled.aside`
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: ${radius.sm}px;
  background: ${color.blue50};
  color: ${color.grey800};
  font-size: 14px;
`;

const Legend = styled.ul`
  display: grid;
  gap: 5px;
  margin: 14px 0 0;
  padding-left: 20px;
  color: ${color.grey700};
  font-size: 14px;
`;

const StorageTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  text-align: left;
  overflow-wrap: anywhere;

  th,
  td {
    padding: 8px 6px;
    border-bottom: 1px solid ${color.grey200};
    vertical-align: top;
  }

  thead {
    background: ${color.grey100};
  }
`;

const Stack = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    padding: 5px 10px;
    border-radius: ${radius.sm}px;
    color: ${color.grey800};
    background: ${color.blue50};
    font-size: 13px;
  }
`;
