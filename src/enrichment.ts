import { enrichWordPool } from "./core/rules";

const ENDPOINT = "https://randomlexicon.com/api/random-word?lang=en&minLen=3&maxLen=8";
const REQUEST_COUNT = 4;
const TIMEOUT_MS = 3000;

async function requestOptionalWord(): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(ENDPOINT, { signal: controller.signal });
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

export async function enrichPool(pool: readonly string[]): Promise<readonly string[]> {
  const results = await Promise.allSettled(
    Array.from({ length: REQUEST_COUNT }, requestOptionalWord),
  );
  // The API is optional: rejected requests are deliberately dropped so enrichment never delays or interrupts play.
  const payloads = results.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  return enrichWordPool(pool, payloads);
}
