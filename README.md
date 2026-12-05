# 식단 기록 (meal-log)

`간장1 특란5 버터1 밥1`처럼 한 줄로 적으면 음식, 수량, 중량, 칼로리, 탄단지, 나트륨으로 나눠서 기록하는 개인용 앱.

## 동작 방식

1. 입력 → `POST /api/parse`
2. AI SDK `generateText` + `Output.object(zod 스키마)`로 LLM이 정해진 형식의 JSON만 돌려준다 (LangChain `JsonOutputParser` 역할, 스키마 검증 포함).
3. **내 사전(foods 테이블)**에 있는 음식은 LLM 추정치를 버리고 사전의 단위·100g당 값으로 계산 → `사전` 표시
4. 사전에 없는 음식은 LLM 추정치 사용 → `AI 추정` 표시. "사전에 저장"을 누르면 다음부터 고정값으로 쓴다.
5. 표에서 수량/중량을 고친 뒤 저장 → meals 테이블

LLM은 Vercel AI Gateway로 호출한다 (기본 `openai/gpt-oss-120b`(무료 티어 가능), `PARSE_MODEL`로 변경).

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
3. `APP_PASSWORD` 환경변수 추가
4. AI Gateway는 Vercel 배포 환경에서 OIDC로 자동 인증된다 (로컬에서는 `vercel env pull` 또는 `AI_GATEWAY_API_KEY`)
5. 환경변수를 추가한 뒤 **Redeploy** (첫 배포 이후에 넣은 값은 재배포해야 반영됨)
6. Neon DB에 `npm run db:setup` 한 번 실행

## 고치고 싶을 때

- 하루 목표치: `src/lib/nutrition.ts`의 `DAILY_GOALS`
- 기본 사전 값: `db/schema.sql` (100g당 근사값이라 식약처 식품영양성분DB 값으로 바꾸는 걸 추천)
- `밥200g`처럼 g/ml를 붙이면 수량 대신 중량으로 계산한다.
- 파싱 규칙(“반”=0.5 등): `src/lib/parse.ts`의 프롬프트
