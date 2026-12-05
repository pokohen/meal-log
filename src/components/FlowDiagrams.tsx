import type { ReactNode } from "react";
import { color, radius } from "../styles/theme";

type Point = { x: number; y: number };

export const diagramWidth = 800;

function NodeBox({ x, y, width, title, titleSize, detail, chip, database }: Point & {
  width: number;
  title: string;
  titleSize?: number;
  detail?: string;
  chip?: string;
  database?: boolean;
}) {
  const height = chip ? 94 : detail ? 62 : 40;
  return (
    <g transform={`translate(${x},${y})`}>
      <rect width={width} height={height} rx={radius.sm} fill={database ? color.blue50 : color.white}
        stroke={database ? color.blue500 : color.grey300} strokeWidth={database ? 2 : 1} />
      <text x={width / 2} y={detail ? 26 : 25} fontSize={titleSize} fontWeight="700">{title}</text>
      {detail && <text x={width / 2} y={47} fontSize="13" fill={color.grey700}>{detail}</text>}
      {chip && (
        <>
          <rect x="8" y="59" width={width - 16} height="26" rx={radius.sm} fill={color.blue50} />
          <text x={width / 2} y="77" fontSize="13" fill={color.grey800}>{chip}</text>
        </>
      )}
    </g>
  );
}

function Diagram({ id, height, label, children }: {
  id: string;
  height: number;
  label: string;
  children: ReactNode;
}) {
  return (
    <svg viewBox={`0 0 ${diagramWidth} ${height}`} role="img" aria-label={label}
      fill={color.grey900} fontSize="15" textAnchor="middle">
      <defs>
        <marker id={id} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0L8 4L0 8Z" fill={color.grey600} />
        </marker>
      </defs>
      {children}
    </svg>
  );
}

function Arrow({ to, path, dashed = false }: { to: string; path: string; dashed?: boolean }) {
  return <path d={path} fill="none" stroke={color.grey600} strokeWidth="1.5"
    strokeDasharray={dashed ? "5 4" : undefined} markerEnd={`url(#${to})`} />;
}

export function GraphDiagram() {
  return (
    <Diagram id="graph-arrow" height={806} label="LangGraph 분석 흐름. 항목을 분리하고 음식을 찾은 뒤, 필요한 브랜드 질문, 웹 조회, 수량 질문을 거쳐 계산합니다.">
      <Arrow to="graph-arrow" path="M400 48V68" />
      <Arrow to="graph-arrow" path="M400 162V184" />
      <Arrow to="graph-arrow" path="M400 278V302" />
      <Arrow to="graph-arrow" path="M298 344H145V416" />
      <Arrow to="graph-arrow" path="M502 344H655V416" />
      <Arrow to="graph-arrow" path="M400 386V654" />
      <Arrow to="graph-arrow" path="M45 510V566H10V371H95V416" />
      <Arrow to="graph-arrow" path="M268 457H302V374H371" />
      <Arrow to="graph-arrow" path="M527 486H480V654" />
      <Arrow to="graph-arrow" path="M655 510V570" dashed />
      <Arrow to="graph-arrow" path="M655 610V724H575" dashed />
      <Arrow to="graph-arrow" path="M400 748V766" />

      <NodeBox x={350} y={8} width={100} title="START" />
      <NodeBox x={220} y={68} width={360} title="split · 항목 분리"
        detail="한 줄 입력을 음식·브랜드·수량·명시 중량으로 나눔"
        chip="gpt-oss-120b · AI Gateway · 구조화 출력(zod)" />
      <NodeBox x={180} y={184} width={440} title="resolve · 음식 찾기"
        detail="① 내 사전 이름·별칭 → ② 글자 유사도·브랜드 → ③ 의미 검색"
        chip="foods · food_items · pg_trgm · pgvector" />

      <path d="M400 302L502 344L400 386L298 344Z" fill={color.blue50} stroke={color.blue500} />
      <text x="400" y="349" fontWeight="700">검색 결과</text>
      <g fontSize="13" fill={color.grey700}>
        <text x="218" y="334">브랜드 후보 여러 개</text>
        <text x="573" y="334">DB에 없음</text>
        <text x="440" y="410">모두 찾음</text>
        <text x="327" y="632">필요 시 수량 질문</text>
        <text x="103" y="587">애매한 항목이 더 있으면</text>
        <rect x="661" y="532" width="136" height="24" rx={radius.sm} fill={color.white} />
        <text x="729" y="549">실패 시 gpt-oss 추정</text>
      </g>

      <NodeBox x={22} y={416} width={246} title="askBrand · 브랜드 질문"
        detail="실행을 멈추고 사용자 답으로 재개"
        chip="interrupt() → Command({ resume })" />
      <NodeBox x={527} y={416} width={256} title="웹 검색 · 음식마다 Send"
        detail="병렬 조회 → 리듀서(reducer)로 결과 합치기"
        chip="Claude Opus 5.5 · web_search" />
      <NodeBox x={527} y={570} width={256} title="gpt-oss 추정" />
      <NodeBox x={225} y={654} width={350} title="assemble · 계산"
        detail="수량 × 1회 제공량 → 중량 → 영양 계산"
        chip="명시한 중량이 있으면 우선 적용" />
      <NodeBox x={350} y={766} width={100} title="END" />
    </Diagram>
  );
}

const lanes = ["사용자", "화면", "API (Vercel Functions)", "DB (Neon)"];

export function ServiceDiagram() {
  return (
    <Diagram id="service-arrow" height={688} label="사용자, 화면, API, DB의 서비스 흐름. 분석과 질문 응답은 체크포인트와 검색 결과를 저장하고, 기록하기는 meals와 foods에 씁니다.">
      {lanes.map((lane, index) => (
        <g key={lane} transform={`translate(${index * 200},0)`}>
          <rect x="2" y="2" width="196" height="684" rx={radius.md} fill={color.grey50} />
          <rect x="2" y="2" width="196" height="40" rx={radius.md} fill={color.blue50} />
          <text x="100" y="28" fontWeight="700">{lane}</text>
        </g>
      ))}

      <Arrow to="service-arrow" path="M183 90H217" />
      <Arrow to="service-arrow" path="M383 90H407" />
      <Arrow to="service-arrow" path="M593 90H608V156H613" />
      <Arrow to="service-arrow" path="M608 156V356H613" />
      <Arrow to="service-arrow" path="M468 110V238H383" />
      <Arrow to="service-arrow" path="M300 258V292" />
      <Arrow to="service-arrow" path="M383 312H407" />
      <Arrow to="service-arrow" path="M455 292V274H340V258" />
      <path d="M593 312H608" fill="none" stroke={color.grey600} strokeWidth="1.5" />
      <path d="M537 110V136H599V306" fill="none" stroke={color.grey600} strokeWidth="1.5" />
      <Arrow to="service-arrow" path="M599 318V385H383" />
      <path d="M500 332V385" fill="none" stroke={color.grey600} strokeWidth="1.5" />
      <Arrow to="service-arrow" path="M217 395H100V456" />
      <Arrow to="service-arrow" path="M183 476H500V509" />
      <Arrow to="service-arrow" path="M593 529H613" />
      <Arrow to="service-arrow" path="M700 560V609" />
      <g fill={color.grey700} fontSize="13">
        <text x="424" y="229">질문이면</text>
        <text x="410" y="266">추가 질문</text>
        <text x="455" y="377">분석 완료</text>
        <text x="744" y="589">기록 저장 후</text>
      </g>

      <NodeBox x={17} y={70} width={166} title="음식 한 줄 입력" />
      <NodeBox x={217} y={70} width={166} title="분석 누르기" />
      <NodeBox x={407} y={70} width={186} title="POST /api/parse" />
      <NodeBox x={613} y={125} width={174} title="checkpoints" detail="질문 대기 상태" database />
      <NodeBox x={217} y={218} width={166} title="말풍선 질문" />
      <NodeBox x={217} y={292} width={166} title="브랜드·수량 답변 전송" />
      <NodeBox x={407} y={292} width={186} title="POST /api/parse-answer" titleSize={14} />
      <NodeBox x={613} y={325} width={174} title="food_items" detail="웹 검색 캐시 · 브랜드 · URL" database />
      <NodeBox x={217} y={374} width={166} title="확인 화면" detail="수량·중량 수정" />
      <NodeBox x={17} y={456} width={166} title="기록하기" />
      <NodeBox x={407} y={509} width={186} title="POST /api/meals" />
      <NodeBox x={613} y={498} width={174} title="meals" detail="식사 기록" database />
      <NodeBox x={613} y={609} width={174} title="foods" detail="내 사전 · 자동 등록" database />
    </Diagram>
  );
}
