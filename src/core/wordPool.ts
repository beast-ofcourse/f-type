import committedWords from "../assets/word-pool.json";
import { prepareWordPool, wordsInBand } from "./rules";

export const wordPool: readonly string[] = prepareWordPool(committedWords);

export function wordsFromPool(minLength: number, maxLength: number): readonly string[] {
  return wordsInBand(wordPool, minLength, maxLength);
}
