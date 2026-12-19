import { FoodItem, HistoryItem } from '../types';

/**
 * TF-IDF TASTE MODEL  ("remembers what you like")
 * ------------------------------------------------
 * This is the machine-learning part of FoodWise. It is a small, classic
 * text-similarity model written from scratch (no library needed):
 *
 *   1. Every dish is turned into a short text:
 *        category + meal type + ingredients + diet tags
 *      Every past meal in the user's history is also a short text:
 *        dish name + cuisine
 *   2. TF-IDF turns each text into a vector of numbers.
 *        TF  (term frequency)          = how often a word appears in this text
 *        IDF (inverse document freq.)  = how rare the word is in ALL texts
 *      Rare, meaningful words ("karahi", "paneer") get a high weight,
 *      common words ("chicken") get a low weight.
 *   3. The "taste profile" of the user is the AVERAGE vector of the meals
 *      he/she has eaten before.
 *   4. Each dish is scored by COSINE SIMILARITY to that profile:
 *        1.0 = very similar to what the user usually eats, 0 = nothing in common.
 *
 * With no history every dish gets a neutral 0.5, so new users are not punished.
 * The engine uses this value only as a small nudge (+/- 2 points of 100) on top
 * of its explainable rules - see recommendationEngine.ts.
 */

type Vector = Map<string, number>;

/** Lower-case words of a text, without punctuation. */
function tokenize(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1);
}

/** The text that describes one dish. */
export function foodText(food: FoodItem): string {
  return [food.category, food.mealType, ...food.ingredients, ...food.dietaryTags].join(' ');
}

/** The text that describes one past meal. */
function historyText(h: HistoryItem): string {
  return `${h.foodName} ${h.cuisine}`;
}

/** Cosine similarity of two sparse vectors (0 = unrelated, 1 = identical direction). */
function cosine(a: Vector, b: Vector): number {
  let dot = 0;
  a.forEach((va, word) => { const vb = b.get(word); if (vb) dot += va * vb; });
  const norm = (v: Vector) => Math.sqrt(Array.from(v.values()).reduce((s, x) => s + x * x, 0));
  const na = norm(a), nb = norm(b);
  return na && nb ? dot / (na * nb) : 0;
}

/**
 * Returns { foodId -> similarity (0..1) } for every candidate dish.
 * `foods` are the dishes that may be recommended, `history` the user's past meals.
 */
export function tasteSimilarity(foods: FoodItem[], history: HistoryItem[]): Map<string, number> {
  const result = new Map<string, number>();
  if (!foods.length || !history.length) {
    foods.forEach((f) => result.set(f.id, 0.5)); // neutral: cold start
    return result;
  }

  // All texts together form the "corpus" that IDF is measured on.
  const docs = [...foods.map((f) => tokenize(foodText(f))), ...history.map((h) => tokenize(historyText(h)))];

  // Document frequency: in how many texts does each word occur?
  const df = new Map<string, number>();
  docs.forEach((words) => new Set(words).forEach((w) => df.set(w, (df.get(w) || 0) + 1)));
  const n = docs.length;
  // Smoothed IDF (same formula as scikit-learn): ln((1+n)/(1+df)) + 1
  const idf = (w: string) => Math.log((1 + n) / (1 + (df.get(w) || 0))) + 1;

  // TF-IDF vector of one text.
  const vectorOf = (words: string[]): Vector => {
    const tf = new Map<string, number>();
    words.forEach((w) => tf.set(w, (tf.get(w) || 0) + 1));
    const v: Vector = new Map();
    tf.forEach((count, w) => v.set(w, count * idf(w)));
    return v;
  };

  // Taste profile = average of the vectors of the past meals.
  const profile: Vector = new Map();
  history.forEach((h) => {
    vectorOf(tokenize(historyText(h))).forEach((val, w) => profile.set(w, (profile.get(w) || 0) + val / history.length));
  });

  foods.forEach((f) => result.set(f.id, cosine(vectorOf(tokenize(foodText(f))), profile)));
  return result;
}
