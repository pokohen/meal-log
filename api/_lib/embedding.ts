import { embed } from "ai";

export const EMBEDDING_MODEL = "alibaba/qwen3-embedding-8b";
export const EMBEDDING_DIMENSIONS = 1536;
export const QUERY_INSTRUCTION = "Instruct: Given a Korean food name, retrieve the same dish (not merely similar dishes)\nQuery: ";

export function toVector(values: number[]): number[] {
  const vector = values.slice(0, EMBEDDING_DIMENSIONS);
  const norm = Math.hypot(...vector);
  if (vector.length !== EMBEDDING_DIMENSIONS || !Number.isFinite(norm) || norm === 0) {
    throw new Error("Invalid food embedding");
  }
  return vector.map((value) => value / norm);
}

export function foodEmbeddingText(name: string, brand: string | null): string {
  return [brand?.trim(), name.trim()].filter(Boolean).join(" ");
}

async function embedFoodText(value: string): Promise<string | null> {
  try {
    const { embedding } = await embed({ model: EMBEDDING_MODEL, value });
    return JSON.stringify(toVector(embedding));
  } catch {
    console.warn("Food embedding failed");
    return null;
  }
}

export function foodEmbedding(name: string, brand: string | null): Promise<string | null> {
  return embedFoodText(foodEmbeddingText(name, brand));
}

export function foodQueryEmbedding(name: string, brand: string | null): Promise<string | null> {
  return embedFoodText(`${QUERY_INSTRUCTION}${foodEmbeddingText(name, brand)}`);
}

export async function guideQueryEmbedding(question: string): Promise<string> {
  const { embedding } = await embed({
    model: EMBEDDING_MODEL,
    value: `Instruct: Given a question about diet and nutrition, retrieve guideline passages that answer it\nQuery: ${question}`,
  });
  return JSON.stringify(toVector(embedding));
}
