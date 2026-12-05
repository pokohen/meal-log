import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const per100g = { kcal: 100, carbs: 10, protein: 5, fat: 2, sodium: 20 };
const foods = [{ name: "밥", aliases: [], unit: "공기", grams_per_unit: 200, per100g }];
const parsed = [
  { input: "밥1", name: "밥", brand: null, quantity: 1, explicitGrams: null },
  { input: "테스트 만두1", name: "만두", brand: "테스트", quantity: 1, explicitGrams: null },
  { input: "테스트 만두2", name: "만두", brand: "테스트", quantity: 2, explicitGrams: null },
];

// Load the production graph with in-memory checkpoints and stub external services.
const apiLibUrl = new URL("../api/_lib/", import.meta.url);
const graphUrl = new URL("graph.ts", apiLibUrl).href;
const stubs = new Map([
  ["@langchain/langgraph-checkpoint-postgres", `
    import { MemorySaver } from ${JSON.stringify(import.meta.resolve("@langchain/langgraph"))};
    export const PostgresSaver = { fromConnString: () => new MemorySaver() };
  `],
  ["ai", `
    export const Output = { object: ({ schema }) => schema };
    export const generateText = async () => ({ output: { items: ${JSON.stringify(parsed)} } });
    export const embed = async () => ({ embedding: [] });
  `],
  ["./db.js", "export const sql = async () => [];"],
  ["./claude.js", `
    export const lookupFoodOnWeb = async (name, brand) => ({
      name, brand, unit: "개", gramsPerUnit: 30, per100g: ${JSON.stringify(per100g)},
      sourceUrl: "https://example.com/mandu", isEstimate: false,
    });
  `],
]);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL === graphUrl && stubs.has(specifier)) {
      return { url: `data:text/javascript,${encodeURIComponent(stubs.get(specifier))}`, shortCircuit: true };
    }
    if (context.parentURL?.startsWith(apiLibUrl.href) &&
        (specifier.startsWith("./") || specifier.startsWith("../")) && specifier.endsWith(".js")) {
      return nextResolve(specifier.replace(/\.js$/, ".ts"), context);
    }
    return nextResolve(specifier, context);
  },
});
const { streamParse } = await import(graphUrl);
hooks.deregister();

const events = [];
const result = await streamParse("밥1, 테스트 만두1, 테스트 만두2", foods, (event) => events.push(event));
assert.equal(result.status, "done");
assert.deepEqual(result.items.map(({ name, grams, source }) => [name, grams, source]), [
  ["밥", 200, "dict"],
  ["테스트 만두", 30, "web"],
  ["테스트 만두", 60, "web"],
]);
assert.deepEqual(events.filter(({ type }) => type === "node").map(({ node }) => node), [
  "split", "resolve", "lookupOne", "lookupOne", "joinLookups", "assemble",
]);
assert.deepEqual(events.filter(({ step }) => step === "webLookupDone").map(({ label }) => label), [
  "'만두' 찾음", "'만두' 찾음",
]);

console.log("Lookup fan-out and join checks passed.");
