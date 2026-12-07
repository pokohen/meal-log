import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { embedMany } from "ai";
import { CHUNK_SIZE as size, CHUNK_OVERLAP as overlap, chunkText, splitGuideDocument } from "../api/_lib/chunk.ts";
import { EMBEDDING_MODEL, toVector } from "../api/_lib/embedding.ts";
import { GUIDE_DOC } from "../src/lib/guide.ts";

const sql = neon(process.env.DATABASE_URL);
const document = readFileSync(new URL(`../db/docs/${GUIDE_DOC}.txt`, import.meta.url), "utf8");
const { body } = splitGuideDocument(document);
if (!body.trim()) throw new Error("Guide document body is empty");

const chunks = chunkText(body, size, overlap);
const { embeddings } = await embedMany({
  model: EMBEDDING_MODEL,
  values: chunks.map(({ content }) => content),
});
const vectors = embeddings.map((embedding) => JSON.stringify(toVector(embedding)));

const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
const statements = schema.split(";").map((statement) => statement.replace(/^\s*--.*$/gm, "").trim());
const setup = statements.filter((statement) => /^(create extension if not exists vector|create table if not exists guide_chunks\s*\(|create index if not exists guide_chunks_embedding_idx\s)/.test(statement));
if (setup.length !== 3) throw new Error("Guide schema is missing setup statements");

await sql.transaction([
  sql`select pg_advisory_xact_lock(hashtext('meal-log:guide-ingest'))`,
  ...setup.map((statement) => sql.query(statement)),
  sql`delete from guide_chunks where doc = ${GUIDE_DOC}`,
  ...chunks.map(({ index, start, end, content }) => sql`
    insert into guide_chunks (doc, chunk_index, start_char, end_char, content, embedding)
    values (${GUIDE_DOC}, ${index}, ${start}, ${end}, ${content}, ${vectors[index]}::vector)
  `),
]);

console.log({ chunks: chunks.length, size, overlap });
