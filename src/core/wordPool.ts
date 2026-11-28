import committedWords from "../assets/word-pool.json";
import { prepareWordPool } from "./rules";

export const wordPool: readonly string[] = prepareWordPool(committedWords);
