import type {
  DomPoint,
  SpeechChunk,
  SpeechDocumentModel,
  SpeechToken,
  SpeechUnit,
} from "../types";

const MAX_SENTENCE_CHARS = 280;
const MAX_CHUNK_CHARS = 220;
const MARKER_SELECTOR = "[data-speech-block-id]";

interface TextRange {
  start: number;
  end: number;
}

interface BuilderSegment {
  outStart: number;
  length: number;
  node?: Text;
  element?: HTMLImageElement;
  startPoint?: DomPoint;
  endPoint?: DomPoint;
}

interface BlockBuilder {
  text: string;
  segments: BuilderSegment[];
}

interface WordCounter {
  nextWordIndex: number;
}

function tokenizeWordRanges(text: string, lang?: string): TextRange[] {
  if (!text) return [];

  try {
    if (typeof Intl.Segmenter === "function") {
      const segmenter = new Intl.Segmenter(lang || undefined, {
        granularity: "word",
      });
      const ranges: TextRange[] = [];

      for (const segment of segmenter.segment(text)) {
        if (segment.isWordLike) {
          ranges.push({
            start: segment.index,
            end: segment.index + segment.segment.length,
          });
        }
      }

      return ranges;
    }
  } catch {
    // Caemos al regex si el idioma no es válido para Intl.Segmenter.
  }

  const ranges: TextRange[] = [];
  const pattern = /[\p{L}\p{N}]+/gu;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }

  return ranges;
}

function getSentenceRanges(text: string, lang?: string): TextRange[] {
  try {
    if (typeof Intl.Segmenter === "function") {
      const segmenter = new Intl.Segmenter(lang || undefined, {
        granularity: "sentence",
      });
      const ranges: TextRange[] = [];

      for (const segment of segmenter.segment(text)) {
        ranges.push({
          start: segment.index,
          end: segment.index + segment.segment.length,
        });
      }

      if (ranges.length > 0) return ranges;
    }
  } catch {
    // Sin separación por frases: se divide por palabras más abajo.
  }

  return [{ start: 0, end: text.length }];
}

function splitRangeByWords(
  text: string,
  start: number,
  end: number,
  lang?: string,
): SpeechChunk[] {
  const slice = text.slice(start, end);
  const words = tokenizeWordRanges(slice, lang);

  if (words.length === 0) {
    if (!slice.trim()) return [];
    return [{ text: slice, start, end }];
  }

  const chunks: SpeechChunk[] = [];
  let firstWordIndex = 0;

  while (firstWordIndex < words.length) {
    const chunkStart = words[firstWordIndex].start;
    let lastWordIndex = firstWordIndex;

    while (
      lastWordIndex + 1 < words.length &&
      words[lastWordIndex + 1].end - chunkStart <= MAX_CHUNK_CHARS
    ) {
      lastWordIndex += 1;
    }

    const nextWord = words[lastWordIndex + 1];
    const chunkEnd = nextWord ? nextWord.start : slice.length;

    chunks.push({
      text: text.slice(start + chunkStart, start + chunkEnd),
      start: start + chunkStart,
      end: start + chunkEnd,
    });

    firstWordIndex = lastWordIndex + 1;
  }

  return chunks;
}

function splitIntoChunks(text: string, lang?: string): SpeechChunk[] {
  if (!text.trim()) return [];
  if (text.length <= MAX_CHUNK_CHARS) {
    return [{ text, start: 0, end: text.length }];
  }

  const sentences = getSentenceRanges(text, lang);
  const chunks: SpeechChunk[] = [];
  let currentStart = -1;
  let currentEnd = -1;

  const flush = () => {
    if (currentStart >= 0 && currentEnd > currentStart) {
      const slice = text.slice(currentStart, currentEnd);
      if (slice.trim()) {
        chunks.push({ text: slice, start: currentStart, end: currentEnd });
      }
    }
    currentStart = -1;
    currentEnd = -1;
  };

  for (const sentence of sentences) {
    const slice = text.slice(sentence.start, sentence.end);
    if (!slice.trim()) continue;

    if (sentence.end - sentence.start > MAX_SENTENCE_CHARS) {
      flush();
      chunks.push(
        ...splitRangeByWords(text, sentence.start, sentence.end, lang),
      );
      continue;
    }

    if (
      currentStart >= 0 &&
      sentence.end - currentStart > MAX_CHUNK_CHARS
    ) {
      flush();
    }

    if (currentStart < 0) currentStart = sentence.start;
    currentEnd = sentence.end;
  }

  flush();
  return chunks;
}

function isBulletMarker(marker: string): boolean {
  return /^[^\p{L}\p{N}]+$/u.test(marker);
}

function createMarkerUnit(
  element: HTMLElement,
  lang: string | undefined,
  counter: WordCounter,
): SpeechUnit | null {
  const raw = (element.textContent ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return null;

  const spoken = isBulletMarker(raw) ? "viñeta" : raw;
  const wordIndex = counter.nextWordIndex;
  counter.nextWordIndex += 1;

  const token: SpeechToken = {
    start: 0,
    end: spoken.length,
    startPoint: { node: element, offset: 0 },
    endPoint: { node: element, offset: element.childNodes.length },
    wordIndex,
  };

  return {
    tokens: [token],
    chunks: splitIntoChunks(spoken, lang),
  };
}

function pushSpace(builder: BlockBuilder): void {
  if (builder.text.length === 0) return;
  if (/\s$/.test(builder.text)) return;
  builder.text += " ";
}

function addTextNode(builder: BlockBuilder, node: Text): void {
  if (node.data.length === 0) return;

  const outStart = builder.text.length;
  builder.text += node.data;
  builder.segments.push({
    outStart,
    length: node.data.length,
    node,
  });
}

function addImageAlt(builder: BlockBuilder, image: HTMLImageElement): void {
  const alt = (image.getAttribute("alt") ?? "").replace(/\s+/g, " ").trim();
  const parent = image.parentNode;
  if (!alt || !parent) return;

  const index = Array.prototype.indexOf.call(parent.childNodes, image);
  if (index < 0) return;

  pushSpace(builder);
  const outStart = builder.text.length;
  builder.text += alt;
  builder.segments.push({
    outStart,
    length: alt.length,
    element: image,
    startPoint: { node: parent, offset: index },
    endPoint: { node: parent, offset: index + 1 },
  });
  pushSpace(builder);
}

function walkNode(builder: BlockBuilder, node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    addTextNode(builder, node as Text);
    return;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return;

  const element = node as HTMLElement;

  if (element.hasAttribute("data-speech-block-id")) {
    return;
  }

  if (element.tagName === "IMG") {
    addImageAlt(builder, element as HTMLImageElement);
    return;
  }

  if (element.tagName === "BR") {
    pushSpace(builder);
    builder.text += " ";
    return;
  }

  if (element.tagName === "INPUT" || element.tagName === "SCRIPT") {
    return;
  }

  for (const child of Array.from(element.childNodes)) {
    walkNode(builder, child);
  }
}

function resolveStartPoint(
  segments: BuilderSegment[],
  offset: number,
): { point: DomPoint; element?: HTMLImageElement } | undefined {
  for (const segment of segments) {
    if (offset < segment.outStart) break;
    if (offset >= segment.outStart + segment.length) continue;

    if (segment.node) {
      return {
        point: { node: segment.node, offset: offset - segment.outStart },
      };
    }

    if (segment.startPoint) {
      return { point: segment.startPoint, element: segment.element };
    }
  }

  return undefined;
}

function resolveEndPoint(
  segments: BuilderSegment[],
  offset: number,
): { point: DomPoint; element?: HTMLImageElement } | undefined {
  for (const segment of segments) {
    if (offset <= segment.outStart) break;
    if (offset > segment.outStart + segment.length) continue;

    if (segment.node) {
      return {
        point: { node: segment.node, offset: offset - segment.outStart },
      };
    }

    if (segment.endPoint) {
      return { point: segment.endPoint, element: segment.element };
    }
  }

  return undefined;
}

function createTextUnit(
  element: HTMLElement,
  lang: string | undefined,
  counter: WordCounter,
): SpeechUnit | null {
  const builder: BlockBuilder = { text: "", segments: [] };

  for (const child of Array.from(element.childNodes)) {
    walkNode(builder, child);
  }

  if (!builder.text.trim()) return null;

  const tokens: SpeechToken[] = [];
  const ranges = tokenizeWordRanges(builder.text, lang);

  for (const range of ranges) {
    const start = resolveStartPoint(builder.segments, range.start);
    const end = resolveEndPoint(builder.segments, range.end);
    if (!start || !end) continue;

    const wordIndex = counter.nextWordIndex;
    counter.nextWordIndex += 1;

    tokens.push({
      start: range.start,
      end: range.end,
      startPoint: start.point,
      endPoint: end.point,
      wordIndex,
      mediaElement: start.element ?? end.element,
    });
  }

  if (tokens.length === 0) return null;

  return {
    tokens,
    chunks: splitIntoChunks(builder.text, lang),
  };
}

export function buildSpeechModel(
  root: HTMLElement,
  lang?: string,
): SpeechDocumentModel {
  const allElements = Array.from(
    root.querySelectorAll<HTMLElement>(MARKER_SELECTOR),
  );

  const elements = allElements.filter((element) => {
    const ancestor = element.parentElement?.closest(MARKER_SELECTOR);
    return !ancestor || !root.contains(ancestor);
  });

  const units: SpeechUnit[] = [];
  const tokens: SpeechToken[] = [];
  const counter: WordCounter = { nextWordIndex: 0 };

  for (const element of elements) {
    const unit = element.hasAttribute("data-speech-marker")
      ? createMarkerUnit(element, lang, counter)
      : createTextUnit(element, lang, counter);

    if (!unit) continue;

    units.push(unit);
    tokens.push(...unit.tokens);
  }

  return { units, tokens };
}

export function findTokenAtOffset(
  tokens: readonly SpeechToken[],
  offset: number,
): SpeechToken | undefined {
  if (tokens.length === 0) return undefined;

  let low = 0;
  let high = tokens.length - 1;
  let candidateIndex = -1;

  while (low <= high) {
    const middle = (low + high) >> 1;

    if (tokens[middle].start <= offset) {
      candidateIndex = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  const candidate = candidateIndex >= 0 ? tokens[candidateIndex] : undefined;

  if (candidate && offset < candidate.end) return candidate;

  const next = tokens[candidateIndex + 1];
  if (next) return next;

  return undefined;
}

export function createRangeForPoints(
  start: DomPoint,
  end: DomPoint,
): Range | null {
  try {
    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return range;
  } catch {
    return null;
  }
}
