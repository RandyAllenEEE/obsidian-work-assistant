// Based on Better Word Count by Luke Leppan. Keep this self-contained so the
// inline Web Worker and the synchronous fallback run exactly the same code.
export function countWords(text: string): number {
  const words = /[a-zA-Z0-9_\u0392-\u03c9\u00c0-\u00ff\u0600-\u06ff]+|[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af\u{20000}-\u{2FA1F}]/gu;
  let count = 0;
  while (words.test(text)) count++;
  return count;
}

// Used only on the first observation of an existing pre-migration baseline.
export function legacyWordCount(text: string): number {
  const matches = text.match(/[a-zA-Z0-9_\u0392-\u03c9\u00c0-\u00ff\u0600-\u06ff]+|[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff\u3040-\u309f\uac00-\ud7af]+/g);
  return matches?.reduce((sum, word) => sum + (word.charCodeAt(0) > 19968 ? word.length : 1), 0) ?? 0;
}
