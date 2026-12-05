export function splitNdjsonLines(buffer: string, chunk: string) {
  const lines = (buffer + chunk).split("\n");
  const remainder = lines.pop() ?? "";
  return { lines, remainder };
}
