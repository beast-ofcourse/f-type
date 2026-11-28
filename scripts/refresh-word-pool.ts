import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deriveDifficulty, prepareWordPool, wordsInBand } from "../src/core/rules.ts";

const SOURCE_URL =
  "https://raw.githubusercontent.com/first20hours/google-10000-english/master/google-10000-english-usa-no-swears.txt";
const OUTPUT_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/assets/word-pool.json",
);

const response = await fetch(SOURCE_URL);
if (!response.ok) {
  throw new Error(`Word source request failed: ${response.status} ${response.statusText}`);
}

const pool = prepareWordPool((await response.text()).split(/\r?\n/));
await mkdir(dirname(OUTPUT_PATH), { recursive: true });
await writeFile(OUTPUT_PATH, `${JSON.stringify(pool, null, 2)}\n`, "utf8");

console.log(`Wrote ${pool.length} words to src/assets/word-pool.json`);
for (const elapsedSeconds of [0, 30, 60, 90, 120]) {
  const { minLength, maxLength } = deriveDifficulty(elapsedSeconds);
  console.log(
    `  ${minLength}-${maxLength} letters: ${wordsInBand(pool, minLength, maxLength).length}`,
  );
}
