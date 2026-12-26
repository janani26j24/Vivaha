export const DEFAULT_QUIZ_COUNT = 5;
export const MAX_QUIZ_COUNT = 20;

export function pickQuestions(pool, count, random = Math.random) {
  const result = pool.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result.slice(0, Math.max(0, Math.min(count, result.length)));
}
