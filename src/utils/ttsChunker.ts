export function prepareTextForSpeech(
  rawText: string,
  options?: { stripMarkdown?: boolean }
): string {
  let text = rawText.replace(/\r\n/g, '\n').trim();
  if (!text) return '';

  if (options?.stripMarkdown) {
    // Strip markdown formatting symbols cleanly without altering or summarizing wording
    text = text
      // Fenced code blocks: remove triple backtick delimiters and optional language tag
      .replace(/```[^\n]*\n([\s\S]*?)```/g, '$1')
      .replace(/```([\s\S]*?)```/g, '$1')
      // Markdown table separator rows (e.g. | :--- | :---: |)
      .replace(/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/gm, '')
      // Markdown table data rows: convert | col1 | col2 | -> col1, col2.
      .replace(/^\s*\|(.+)\|\s*$/gm, (_, row: string) => {
        const cells = row
          .split('|')
          .map((c) => c.trim())
          .filter(Boolean);
        return cells.length > 0 ? `${cells.join(', ')}.` : '';
      })
      // Horizontal rules
      .replace(/^\s*(?:[-*_]\s*){3,}$/gm, '')
      // Inline code, images, links
      .replace(/`([^`]+)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // Headings, unordered list markers, task checkboxes, blockquotes
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/^\s*>\s?/gm, '')
      // Bold, italic, strikethrough
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/~~([^~]+)~~/g, '$1')
      .replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/_([^_\n]+)_/g, '$1');
  }

  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function splitLongSentence(sentence: string, maxChars: number): string[] {
  const trimmed = sentence.trim();
  if (trimmed.length <= maxChars) return [trimmed];

  const pieces: string[] = [];
  let remaining = trimmed;

  while (remaining.length > maxChars) {
    const window = remaining.slice(0, maxChars + 1);
    let splitAt = -1;

    // Prefer natural clause boundaries (semicolon, colon, comma) before plain whitespace
    for (const sep of ['; ', ': ', ', ', ' ']) {
      const idx = window.lastIndexOf(sep);
      if (idx > Math.floor(maxChars * 0.4)) {
        splitAt = idx + (sep === ' ' ? 0 : 1);
        break;
      }
    }

    if (splitAt <= 0) {
      splitAt = maxChars;
    }

    const head = remaining.slice(0, splitAt).trim();
    if (head) pieces.push(head);
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining) pieces.push(remaining);
  return pieces;
}

export function splitTextIntoSpeechChunks(
  rawText: string,
  maxChunkChars = 650
): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let currentChunk = '';

  const flushChunk = () => {
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
      currentChunk = '';
    }
  };

  for (const paragraph of paragraphs) {
    const sentences = paragraph
      .split(/(?<=[.!?]["”')\]]?)\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      const units = splitLongSentence(sentence, maxChunkChars);
      for (const unit of units) {
        const candidate = currentChunk ? `${currentChunk} ${unit}` : unit;
        if (candidate.length <= maxChunkChars) {
          currentChunk = candidate;
        } else {
          flushChunk();
          currentChunk = unit;
        }
      }
    }

    // Keep paragraph breaks crisp between unrelated sections if current chunk is already substantial
    if (currentChunk.length >= Math.floor(maxChunkChars * 0.55)) {
      flushChunk();
    }
  }

  flushChunk();
  return chunks;
}
