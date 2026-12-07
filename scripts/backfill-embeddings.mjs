import { neon } from "@neondatabase/serverless";
import { embedMany } from "ai";
import { EMBEDDING_MODEL, foodEmbeddingText, toVector } from "../api/_lib/embedding.ts";

let selected = 0;
let updated = 0;
let failed = 0;

try {
  const sql = neon(process.env.DATABASE_URL);
  const rows = await sql`select id, name, brand from food_items where embedding is null order by id`;
  selected = rows.length;

  if (selected > 0) {
    const { embeddings } = await embedMany({
      model: EMBEDDING_MODEL,
      values: rows.map(({ name, brand }) => foodEmbeddingText(name, brand)),
    });
    for (const [index, { id }] of rows.entries()) {
      try {
        const vector = JSON.stringify(toVector(embeddings[index]));
        const result = await sql`
          update food_items set embedding = ${vector}::vector
          where id = ${id} and embedding is null returning id
        `;
        updated += result.length;
      } catch {
        failed++;
      }
    }
  }
} catch {
  failed = selected || 1;
}

console.log({ selected, updated, skipped: Math.max(0, selected - updated - failed), failed });
if (failed) process.exitCode = 1;
