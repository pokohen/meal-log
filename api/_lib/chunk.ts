export const CHUNK_SIZE = 400;
export const CHUNK_OVERLAP = 80;

export function chunkText(text: string, size: number, overlap: number) {
  if (!Number.isSafeInteger(size) || !Number.isSafeInteger(overlap) || overlap < 0 || overlap >= size) {
    throw new RangeError("Expected integer chunk sizes with 0 <= overlap < size");
  }

  const chunks = [];
  for (let start = 0; ; start += size - overlap) {
    const end = Math.min(start + size, text.length);
    chunks.push({ index: chunks.length, start, end, content: text.slice(start, end) });
    if (end === text.length) break;
  }
  return chunks;
}

export function splitGuideDocument(text: string) {
  const separator = /\r?\n[ \t]*\r?\n/.exec(text);
  if (!separator) throw new Error("Guide document is missing its attribution separator");
  return {
    header: text.slice(0, separator.index),
    body: text.slice(separator.index + separator[0].length),
  };
}
