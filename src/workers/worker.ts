import { countWords } from "../wordCount";

// This is an inline worker script. 
// We use this pattern to ensure it works in Obsidian without separate file loading issues.

export const WORKER_CODE = `
  const countWords = ${countWords.toString()};
  self.onmessage = function(e) {
    const { id, text } = e.data;
    
    // Hash function to detect changes
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
        const char = text.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    const hashStr = hash.toString();

    const words = countWords(text);
    // Send back the result with the same ID
    self.postMessage({ id, count: words, hash: hashStr });
  };
`;
