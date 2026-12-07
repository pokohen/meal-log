-- 내 음식 사전: 기본 단위와 100g당 영양성분
create table if not exists foods (
  id serial primary key,
  name text not null unique,
  aliases text[] not null default '{}',
  unit text not null,
  grams_per_unit numeric not null,
  kcal numeric not null,
  carbs numeric not null,
  protein numeric not null,
  fat numeric not null,
  sodium numeric not null default 0,
  created_at timestamptz not null default now()
);

-- 식사 기록
create table if not exists meals (
  id serial primary key,
  eaten_on date not null,
  meal_type text not null,
  raw_input text not null,
  items jsonb not null,
  kcal numeric not null,
  carbs numeric not null,
  protein numeric not null,
  fat numeric not null,
  sodium numeric not null,
  created_at timestamptz not null default now()
);

create index if not exists meals_eaten_on_idx on meals (eaten_on);

-- 시작용 사전 (100g당 근사값, 앱에서 덮어쓸 수 있음)
insert into foods (name, aliases, unit, grams_per_unit, kcal, carbs, protein, fat, sodium) values
  ('간장', '{진간장,양조간장}', '큰술', 16, 53, 4.9, 8.1, 0.6, 5500),
  ('특란', '{계란,달걀}', '개', 55, 143, 0.7, 12.6, 9.5, 142),
  ('버터', '{가염버터}', '조각(10g)', 10, 717, 0.1, 0.9, 81, 643),
  ('밥', '{쌀밥,흰밥,공기밥}', '공기', 210, 130, 28.2, 2.7, 0.3, 1)
on conflict (name) do nothing;

create extension if not exists vector;
create extension if not exists pg_trgm;

create table if not exists food_items (
  id serial primary key,
  name text not null,
  brand text,
  aliases text[] not null default '{}',
  unit text not null,
  grams_per_unit numeric not null,
  kcal numeric not null,
  carbs numeric not null,
  protein numeric not null,
  fat numeric not null,
  sodium numeric not null default 0,
  source text not null check (source in ('web', 'ai')),
  source_url text,
  is_estimate boolean not null default true,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create unique index if not exists food_items_name_brand_idx on food_items (lower(name), coalesce(lower(brand), ''));
create index if not exists food_items_name_trgm_idx on food_items using gin (name gin_trgm_ops);
create index if not exists food_items_embedding_idx on food_items using hnsw (embedding vector_cosine_ops);

-- 목표 열량과 섭취 열량 구간별 운동 추천 캐시
create table if not exists exercise_recs (
  id serial primary key,
  kcal_bucket int not null,
  goal int not null,
  result jsonb not null,
  created_at timestamptz default now(),
  unique (kcal_bucket, goal)
);

-- 식생활지침 본문 청크와 검색 임베딩
create table if not exists guide_chunks (
  id serial primary key,
  doc text not null,
  chunk_index int not null,
  start_char int not null,
  end_char int not null,
  content text not null,
  embedding vector(1536),
  unique (doc, chunk_index)
);

create index if not exists guide_chunks_embedding_idx on guide_chunks using hnsw (embedding vector_cosine_ops);
