# 식단 기록 (meal-log)

`제육덮밥, 계란 2개, 밥 반공기`처럼 한 줄로 적으면 음식, 수량, 중량, 칼로리, 탄단지, 나트륨으로 나눠서 기록하는 개인용 앱.

"치킨마요, 밥 반공기"처럼 한 줄로 입력하면 음식·브랜드·수량으로 나눈다. 내 사전과 저장된 음식을 차례로 검색하고, 브랜드를 적지 않았는데 브랜드가 있는 후보가 있으면 어느 걸 먹었는지 물어본다. 그래도 찾지 못한 음식은 Claude로 웹에서 검색하고, 공식 자료가 없으면 AI 추정값을 쓴다. 검색이 끝나면 수량을 적지 않은 음식에 대해 몇 인분(개·공기)인지 물어보고, 기본값은 1이다. 식사를 기록하면 사전 밖의 음식이 자동으로 등록되어 다음부터 사전의 값으로 바로 계산한다.

## 주요 기능

- **한 줄 기록:** `제육덮밥`, `한솥 치킨마요 2개`처럼 적으면 음식별 칼로리와 영양성분을 계산한다.
- **대화형 질문:** 브랜드를 안 적었는데 브랜드가 있는 후보가 있으면 "'제육덮밥'은 어느 걸 드셨어요?", 수량을 안 적으면 "몇 인분 드셨어요?"(기본 1인분)를 물어본다. 브랜드나 수량을 직접 적으면 묻지 않는다.
- **DB 우선 검색과 RAG:** 내 사전과 저장된 음식 DB를 먼저 검색한다. 웹에서 공식 자료를 찾지 못해 추정할 때는 저장된 유사 음식을 참고한다.
- **달력과 주간 요약:** 기록한 날짜로 바로 이동하고, 달력 아래에서 이번 주 하루 평균 칼로리와 아직 안 채운 날을 보여준다.
- **운동 추천:** 그날 먹은 칼로리에 맞는 운동과 따라 할 YouTube 영상을 추천한다. 결과는 100kcal 단위로 저장해 재사용한다.

## 동작 방식

1. `POST /api/parse`가 LangGraph를 실행한다. AI SDK가 입력을 음식명, 브랜드, 수량, 명시된 중량으로 분리한다. 모델이 빈 결과를 내면 한 번 더 시도하고, 그래도 비면 입력 전체를 음식 하나로 처리한다.
2. **내 사전(`foods`)**에서 이름과 별칭을 먼저 확인한다. 사전에 없으면 **`food_items`**의 이름을 글자 유사도(트라이그램)로 비교한다. 입력에 브랜드가 있으면 같은 브랜드만 사용한다.
3. 브랜드를 적지 않았는데 브랜드가 있는 후보가 있으면 LangGraph `interrupt()`로 브랜드를 묻는다(후보 브랜드 + `일반·직접 만든 것` + `기타`). 대기 중인 그래프 상태는 Postgres 체크포인트에 저장되어 `POST /api/parse-answer`로 이어서 실행된다.
4. 검색에서 찾지 못한 항목은 Claude가 웹에서 영양정보를 조회한다. 의미 검색은 Qwen3 임베딩을 사용하며 질문에 검색 지시문을 붙인다. 비슷한 음식 상위 3개(코사인 유사도 0.45 이상)를 웹 조회와 추정 프롬프트에 참고 자료로 넣는다(RAG). 같은 음식과 비슷한 음식의 점수가 겹치므로 의미 검색 결과로 음식을 자동 매칭하지 않는다. 공식 자료가 없어서 추정할 때만 참고 자료를 활용하며, 실제로 활용한 음식명은 확인 화면의 `AI 추정` 배지 옆에 표시한다. Claude 조회 결과는 `food_items`에 저장하고, 호출이 실패하면 AI Gateway가 같은 참고 자료로 추정한다.
5. 입력에 수량이 없으면 같은 방식으로 몇 인분(개·공기 등)인지 묻는다. 기본값은 1이다.
6. 단위당 중량과 100g당 영양성분으로 각 항목을 계산한다. 확인 화면에서 수량이나 중량을 고친 뒤 식사를 저장할 수 있다. 식사를 기록하면 사전 밖의 음식도 최종 수량과 중량을 기준으로 내 사전에 자동 등록된다.
7. `POST /api/exercise`는 서버가 DB에서 그날 칼로리를 계산하고, 캐시(`exercise_recs`)에 없으면 Claude 웹 검색으로 운동과 YouTube 영상을 찾는다. 검색 결과에 실제로 나온 영상 링크만 남긴다.

분리와 Claude 실패 시 추정에는 Vercel AI Gateway의 `PARSE_MODEL`을 쓴다(기본값 `openai/gpt-oss-120b`). 벡터 검색에는 Gateway의 `alibaba/qwen3-embedding-8b`를 쓴다. 4096차원 출력의 앞 1536개 값을 잘라 L2 정규화한 뒤 저장하고, 임베딩 생성에 실패하면 벡터 검색을 건너뛴다. Claude 웹 조회에는 `ANTHROPIC_API_KEY`가 필요하며, 선택 환경변수 `LOOKUP_MODEL`로 모델을 바꿀 수 있다(기본값 `claude-opus-5-5`). 웹 검색을 쓰는 API는 최대 120초까지 실행된다.

로그인 없이 [/flow](/flow)에서 분석 흐름과 데이터 저장 구조를 볼 수 있다.

## 구조

- 프론트: Vite + React + Emotion (`src/`), 디자인 토큰은 `src/styles/theme.ts`
- API: Vercel Functions (`api/*.ts`), 서버 전용 코드는 `api/_lib/`
- 공용 타입·계산: `src/lib/types.ts`, `src/lib/nutrition.ts`
- 인증: `APP_PASSWORD`로 만든 쿠키를 각 API가 확인 (`api/_lib/auth.ts`)

## 로컬 실행

```bash
npx vercel env pull .env.local   # 또는 .env.example을 복사해서 채우기
npm install
npm run db:setup                 # 테이블 생성 + 기본 사전(간장/특란/버터/밥)
npm run dev:vercel               # 프론트 + API 함께 실행 (vercel dev)
```

`npm run dev`는 프론트(Vite)만 띄우므로 API가 필요하면 `dev:vercel`을 쓴다.

기존 `food_items`에서 임베딩이 비어 있는 행을 채우려면 `.env.local`에 DB와 AI Gateway 인증을 설정하고 실행한다. Node.js 22.18 이상에서 실행할 수 있다.

```bash
node --env-file=.env.local scripts/backfill-embeddings.mjs
```

## Vercel 배포

1. **`meal-log` 폴더 안에서 `git init`** 후 이 폴더만 GitHub에 올리고 Vercel에서 Import
   (상위 workspace 폴더에는 키 파일 등이 있으니 거기서 push하지 말 것)
2. Storage → Neon 연결 (`DATABASE_URL` 자동 추가)
3. `APP_PASSWORD` 및 웹 조회용 `ANTHROPIC_API_KEY` 환경변수 추가
4. AI Gateway는 Vercel 배포 환경에서 OIDC로 자동 인증된다 (로컬에서는 `vercel env pull` 또는 `AI_GATEWAY_API_KEY`)
5. 환경변수를 추가한 뒤 **Redeploy** (첫 배포 이후에 넣은 값은 재배포해야 반영됨)
6. Neon DB에 `npm run db:setup` 한 번 실행

## 고치고 싶을 때

- 하루 목표치: `src/lib/nutrition.ts`의 `DAILY_GOALS`
- 기본 사전 값: `db/schema.sql` (100g당 근사값이라 식약처 식품영양성분DB 값으로 바꾸는 걸 추천)
- `밥200g`처럼 g/ml를 붙이면 수량 대신 중량으로 계산한다.
- 파싱 규칙(“반”=0.5 등): `api/_lib/graph.ts`의 프롬프트
- 수량 질문을 건너뛰는 기준(숫자, “두 개”, “반공기” 등): `api/_lib/quantity.ts`
- 운동 추천 프롬프트: `api/_lib/prompts/exercise.ts` (바꾼 뒤에는 `exercise_recs` 캐시를 비워야 새 프롬프트가 반영된다)
