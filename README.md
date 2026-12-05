# 식단 기록 (meal-log)

`제육덮밥, 계란 2개, 밥 반공기`처럼 한 줄로 적으면 음식, 수량, 중량, 칼로리, 탄단지, 나트륨으로 나눠서 기록하는 개인용 앱.

## 동작 방식

1. `POST /api/parse`가 LangGraph를 실행한다. AI SDK가 입력을 음식명, 브랜드, 수량, 명시된 중량으로 분리한다.
2. **내 사전(`foods`)**에서 이름과 별칭을 먼저 확인한다. 사전에 없으면 **`food_items`**의 이름을 트라이그램 유사도로 비교한 뒤, 일치 항목이 없으면 임베딩의 코사인 유사도를 비교한다. 브랜드가 모호하면 일반 음식 항목을 우선하고 후보 목록을 응답에 담는다.
3. 검색에서 찾지 못한 항목은 Claude가 웹에서 영양정보를 조회한다. 출처가 있으면 `웹 검색`, 출처가 없으면 `AI 추정`으로 표시하고 결과를 `food_items`에 저장한다. Claude 조회가 실패하면 AI Gateway의 추정값으로 표시한다.
4. 단위당 중량과 100g당 영양성분으로 각 항목을 계산한다. 확인 화면에서 수량이나 중량을 고친 뒤 식사를 저장할 수 있다. 식사를 기록하면 사전 밖의 음식도 최종 수량과 중량을 기준으로 내 사전에 자동 등록된다.

분리와 Claude 실패 시 추정에는 Vercel AI Gateway의 `PARSE_MODEL`을 쓴다(기본값 `openai/gpt-oss-120b`). 벡터 검색에는 Gateway의 `openai/text-embedding-3-small`을 쓴다. Claude 웹 조회에는 `ANTHROPIC_API_KEY`가 필요하며, 선택 환경변수 `LOOKUP_MODEL`로 모델을 바꿀 수 있다(기본값 `claude-opus-5-5`).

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
