import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { PostgresSaver } from "@langchain/langgraph-checkpoint-postgres";

const sql = neon(process.env.DATABASE_URL);
const statements = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8")
  .split(/;\s*$/m)
  .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
  .filter(Boolean);

for (const stmt of statements) await sql.query(stmt);
const saver = PostgresSaver.fromConnString(process.env.DATABASE_URL);
try {
  await saver.setup();
} finally {
  await saver.end();
}
console.log(`Applied ${statements.length} statements.`);
