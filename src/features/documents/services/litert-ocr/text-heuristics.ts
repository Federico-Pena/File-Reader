import type {
  BlockNode,
  HeadingLevel,
  InlineNode,
  ListMarker,
  ListNode,
  ParagraphNode,
  TableCellNode,
  TableNode,
} from "../../block.types";
import { parseMarker, stripMarker } from "./markers";

/**
 * Paseo de texto plano (`PageResult.text` de litert-ocr) a `BlockNode[]`.
 *
 * litert-ocr arma `page.text` con `blocksText(page.blocks)`:
 * - bloques separados por líneas en blanco;
 * - párrafos con sus líneas ya unidas por espacios;
 * - tablas con celdas separadas por `\t` y filas por `\n`;
 * - listas detectadas por el motor con el marcador ya recortado.
 *
 * Por eso las heurísticas trabajan sobre ese texto:
 * 1. separar bloques por líneas en blanco;
 * 2. desarmar tablas falsas (prosa con tabs) y tablas de viñetas;
 * 3. detectar headings y enumeraciones;
 * 4. volver a unir fragmentos de párrafo que el layout del motor partió;
 * 5. convertir marcadores de lista y URLs en nodos del modelo.
 */

interface ParagraphUnit {
  kind: "paragraph";
  text: string;
}

interface HeadingUnit {
  kind: "heading";
  level: HeadingLevel;
  text: string;
}

interface ListItemUnit {
  kind: "listItem";
  marker: ListMarker;
  ordinal?: number;
  text: string;
}

interface TableUnit {
  kind: "table";
  rows: string[][];
  headerRows: number;
}

interface QuoteUnit {
  kind: "quote";
  text: string;
}

type Unit = ParagraphUnit | HeadingUnit | ListItemUnit | TableUnit | QuoteUnit;

const TERMINAL_PUNCTUATION = /[.!?…:]["'”’»)\]]*$/;
const SENTENCE_CONTINUATION = /[,;—–-]$/;
const STARTS_LOWERCASE = /^\p{Ll}/u;

const FUNCTION_WORDS = new Set(
  [
    "a",
    "al",
    "and",
    "an",
    "are",
    "as",
    "at",
    "be",
    "been",
    "by",
    "con",
    "como",
    "cuando",
    "de",
    "del",
    "donde",
    "e",
    "el",
    "en",
    "es",
    "esta",
    "estas",
    "este",
    "estos",
    "for",
    "from",
    "in",
    "is",
    "la",
    "las",
    "le",
    "les",
    "lo",
    "los",
    "mi",
    "mis",
    "no",
    "o",
    "of",
    "on",
    "para",
    "por",
    "que",
    "se",
    "si",
    "sin",
    "sobre",
    "su",
    "sus",
    "that",
    "the",
    "to",
    "tu",
    "tus",
    "u",
    "un",
    "una",
    "unas",
    "unos",
    "was",
    "were",
    "which",
    "with",
    "y",
  ].map((word) => word.toLowerCase()),
);

const KNOWN_HEADING =
  /^(cap[ií]tulo|ap[ií]tulo|secci[oó]n|parte|unidad|libro|tomo|introducci[oó]n|conclusi[oó]n|resumen|abstract|referencias|bibliograf[ií]a|anexo|ap[eé]ndice|problema central)\b/i;

const INLINE_LINK_PATTERN =
  /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+|[\w.!#$%&'*+/=?^`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;

/** Convierte el texto de una página en bloques del modelo. */
export function pageTextToBlocks(text: string): BlockNode[] {
  if (!text.trim()) return [];

  const parsed = parseChunks(text);
  const classified = classifyUnits(parsed);
  const merged = mergeParagraphFragments(classified);
  return unitsToBlocks(merged);
}

// ---------------------------------------------------------------------------
// 1. Chunks → unidades crudas
// ---------------------------------------------------------------------------

function parseChunks(text: string): Unit[] {
  const normalized = text.replace(/\r\n?/g, "\n");
  const chunks = normalized
    .split(/\n[ \t]*\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const units: Unit[] = [];

  for (const chunk of chunks) {
    const lines = chunk
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) continue;

    if (lines.every((line) => /^>\s?/.test(line))) {
      const text = lines
        .map((line) => line.replace(/^>\s?/, "").trim())
        .filter(Boolean)
        .join(" ");
      if (text) units.push({ kind: "quote", text });
      continue;
    }

    if (lines.length > 1) {
      const rows = toTableRows(lines);
      if (rows) {
        units.push(...parseTableRows(rows));
        continue;
      }

      const markers = lines.map((line) => parseMarker(line));
      if (markers.every((marker) => marker !== undefined)) {
        lines.forEach((line, index) => {
          const marker = markers[index];
          if (marker) pushListItem(units, line, marker);
        });
        continue;
      }

      // Texto multilínea sin tabs: probablemente una tabla de una columna o un
      // bloque raro; lo tratamos como prosa.
      units.push({ kind: "paragraph", text: lines.join(" ") });
      continue;
    }

    const line = lines[0].replace(/\t+/g, " ").trim();
    if (!line) continue;

    const marker = parseMarker(line);
    if (marker) {
      pushListItem(units, line, marker);
      continue;
    }

    units.push({ kind: "paragraph", text: line });
  }

  return units;
}

function toTableRows(lines: string[]): string[][] | null {
  if (!lines.some((line) => line.includes("\t"))) return null;

  const rows = lines.map((line) =>
    line.split("\t").map((cell) => cell.trim()),
  );
  if (rows.some((row) => row.length < 2)) return null;
  return rows;
}

function parseTableRows(rows: string[][]): Unit[] {
  const flattenedRows = rows.map((row) =>
    row
      .filter((cell) => cell.length > 0)
      .join(" ")
      .trim(),
  );
  const markers = flattenedRows.map((row) => parseMarker(row));

  // Tabla falsa armada con ítems de lista: cada fila es "● texto" (o similar).
  if (markers.every((marker) => marker !== undefined)) {
    const items: Unit[] = [];
    flattenedRows.forEach((row, index) => {
      const marker = markers[index];
      if (marker) pushListItem(items, row, marker);
    });
    if (items.length > 0) return items;
  }

  // El layout de litert-ocr suele confundir prosa justificada con tablas:
  // si las celdas parecen oraciones, se aplana todo a un párrafo.
  if (looksLikeProseTable(rows)) {
    return [{ kind: "paragraph", text: flattenedRows.join(" ") }];
  }

  return [
    {
      kind: "table",
      rows,
      headerRows: guessHeaderRows(rows),
    },
  ];
}

function pushListItem(
  units: Unit[],
  line: string,
  marker: { marker: ListMarker; value?: number },
) {
  const text = stripMarker(line);
  if (!text) return;

  units.push({
    kind: "listItem",
    marker: marker.marker,
    ordinal: marker.value,
    text,
  });
}

// ---------------------------------------------------------------------------
// Tablas: heurística conservadora
// ---------------------------------------------------------------------------

function looksLikeProseTable(rows: string[][]): boolean {
  if (rows.length < 2) return true;

  const columnCounts = new Map<number, number>();
  for (const row of rows) {
    columnCounts.set(row.length, (columnCounts.get(row.length) ?? 0) + 1);
  }
  const modalColumns = Math.max(...columnCounts.values());
  const columnCount = [...columnCounts.entries()].find(
    ([, count]) => count === modalColumns,
  )?.[0];
  if (!columnCount || columnCount < 2) return true;
  if (modalColumns / rows.length < 0.8) return true;

  const cells = rows
    .flat()
    .map((cell) => cell.trim())
    .filter(Boolean);
  if (cells.length === 0) return true;

  const averageLength =
    cells.reduce((total, cell) => total + cell.length, 0) / cells.length;
  const longCells = cells.filter(
    (cell) => cell.length >= 60 || /[.!?…]["'”’)]?$/.test(cell),
  ).length;
  // Celdas "atómicas": valores cortos (números, fechas, nombres, códigos).
  const atomicCells = cells.filter(
    (cell) =>
      cell.length <= 24 &&
      (cell.split(/\s+/).length <= 2 || /\d/.test(cell)),
  ).length;
  // Fragmentos de prosa partidos por el layout: empiezan en minúscula y
  // tienen varias palabras.
  const proseFragments = cells.filter(
    (cell) =>
      cell.length > 20 &&
      /^\p{Ll}/u.test(cell) &&
      cell.split(/\s+/).length >= 3,
  ).length;

  return (
    averageLength > 30 ||
    longCells / cells.length >= 0.35 ||
    atomicCells / cells.length < 0.5 ||
    proseFragments / cells.length >= 0.2
  );
}

function guessHeaderRows(rows: string[][]): number {
  if (rows.length < 2) return 0;

  const meanLength = (selectedRows: string[][]): number => {
    const cells = selectedRows
      .flat()
      .map((cell) => cell.trim())
      .filter(Boolean);
    if (cells.length === 0) return 0;
    return cells.reduce((total, cell) => total + cell.length, 0) / cells.length;
  };

  const firstRowHasDigits = rows[0].some((cell) => /\d/.test(cell));
  const restHasDigits = rows
    .slice(1)
    .some((row) => row.some((cell) => /\d/.test(cell)));
  if (!firstRowHasDigits && restHasDigits) return 1;

  return meanLength([rows[0]]) <= meanLength(rows.slice(1)) * 0.8 ? 1 : 0;
}

// ---------------------------------------------------------------------------
// 2. Clasificación: headings y listas enumeradas
// ---------------------------------------------------------------------------

function classifyUnits(units: Unit[]): Unit[] {
  const out: Unit[] = [];

  for (let index = 0; index < units.length; index++) {
    const unit = units[index];

    if (unit.kind !== "paragraph") {
      out.push(unit);
      continue;
    }

    const previous = out[out.length - 1];
    const previousIsColon =
      previous?.kind === "paragraph" && /:\s*$/.test(previous.text);

    if (endsWithColon(unit.text)) {
      const listItems: Unit[] = [];
      let lookahead = index + 1;
      while (lookahead < units.length) {
        const candidate = units[lookahead];
        if (
          candidate.kind !== "paragraph" ||
          !looksLikeListCandidate(candidate.text)
        ) {
          break;
        }
        listItems.push({
          kind: "listItem",
          marker: "bullet",
          text: candidate.text,
        });
        lookahead++;
      }

      if (listItems.length >= 2) {
        out.push(unit, ...listItems);
        index = lookahead - 1;
        continue;
      }
    }

    if (isHeadingText(unit.text, previousIsColon)) {
      out.push({
        kind: "heading",
        level: headingLevel(unit.text),
        text: unit.text,
      });
      continue;
    }

    out.push(unit);
  }

  return out;
}

function endsWithColon(text: string): boolean {
  return /:\s*$/.test(text);
}

function looksLikeListCandidate(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 100) return false;
  if (/[:;,]$/.test(trimmed)) return false;
  // Varias oraciones en el mismo bloque: es prosa, no un ítem.
  if (/[.!?…]\s+\p{Lu}/u.test(trimmed)) return false;
  // Una línea que termina en artículo/preposición/conjunción sigue en la
  // próxima línea: es un párrafo partido, no un ítem de lista.
  if (endsWithFunctionWord(trimmed)) return false;

  const words = trimmed.split(/\s+/);
  if (words.length > 16) return false;
  // Una oración completa terminada en punto suele ser el párrafo que sigue
  // a la lista, no otro ítem.
  if (/[.!…]$/.test(trimmed) && words.length > 6) return false;

  return true;
}

function endsWithFunctionWord(text: string): boolean {
  const lastWord = text.split(/\s+/).pop()?.replace(/[^\p{L}]/gu, "") ?? "";
  return FUNCTION_WORDS.has(lastWord.toLowerCase());
}

function isHeadingText(text: string, previousIsColon: boolean): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 90) return false;
  if (/[.,;:]$/.test(trimmed)) return false;
  if (!/^[\p{Lu}\d¿¡"'«]/u.test(trimmed)) return false;

  const words = trimmed.split(/\s+/);
  if (words.length > 9) return false;

  if (/^\d+(?:\.\d+)*[.)]?\s+\S/.test(trimmed)) return true;
  if (KNOWN_HEADING.test(trimmed)) return true;
  if (isAllCaps(trimmed)) return true;
  if (isTitleCase(words)) return true;

  // Heading en "sentence case" (común en español): corto, sin puntuación
  // final y sin venir después de dos puntos (donde suele haber una lista).
  if (previousIsColon) return false;
  if (words.length < 2) return false;
  return words.length <= 8;
}

function isAllCaps(text: string): boolean {
  const letters = [...text].filter((char) => /\p{L}/u.test(char));
  if (letters.length < 4) return false;
  const uppercase = letters.filter(
    (char) => char === char.toUpperCase() && char !== char.toLowerCase(),
  ).length;
  return uppercase / letters.length >= 0.75;
}

function isTitleCase(words: string[]): boolean {
  const ignored = new Set([
    "a",
    "al",
    "and",
    "de",
    "del",
    "e",
    "el",
    "en",
    "for",
    "in",
    "la",
    "las",
    "los",
    "o",
    "of",
    "on",
    "para",
    "por",
    "the",
    "to",
    "u",
    "un",
    "una",
    "y",
  ]);
  const significant = words.filter(
    (word) => !ignored.has(word.toLowerCase().replace(/[^\p{L}]/gu, "")),
  );
  if (significant.length === 0) return false;

  const capitalized = significant.filter((word) => /^[\p{Lu}\d]/u.test(word));
  return capitalized.length / significant.length >= 0.6;
}

function headingLevel(text: string): HeadingLevel {
  if (/^(cap[ií]tulo|parte|unidad|libro|tomo)\b/i.test(text)) return 1;
  const numbered = /^(\d+(?:\.\d+)*)[.)]?\s+/.exec(text);
  if (numbered) {
    const depth = numbered[1].split(".").length;
    return Math.min(6, Math.max(1, depth)) as HeadingLevel;
  }
  return 2;
}

// ---------------------------------------------------------------------------
// 3. Unir fragmentos de párrafo partidos por el layout del motor
// ---------------------------------------------------------------------------

function mergeParagraphFragments(units: Unit[]): Unit[] {
  const out: Unit[] = [];

  for (const unit of units) {
    if (unit.kind !== "paragraph") {
      out.push(unit);
      continue;
    }

    const previous = out[out.length - 1];
    if (
      previous?.kind === "paragraph" &&
      shouldMergeParagraphs(previous.text, unit.text)
    ) {
      out[out.length - 1] = {
        kind: "paragraph",
        text: joinParagraphText(previous.text, unit.text),
      };
      continue;
    }

    out.push(unit);
  }

  return out;
}

function shouldMergeParagraphs(previous: string, next: string): boolean {
  const prev = previous.trim();
  const following = next.trim();
  if (!prev || !following) return false;

  if (SENTENCE_CONTINUATION.test(prev)) return true;
  if (TERMINAL_PUNCTUATION.test(prev)) return false;
  if (STARTS_LOWERCASE.test(following)) return true;

  // Una línea corta sin puntuación seguida de mayúscula suele ser un heading
  // o un ítem de lista que perdió el marcador, no una continuación.
  if (endsWithFunctionWord(prev)) return true;
  if (prev.length >= 60) return true;

  return false;
}

function joinParagraphText(previous: string, next: string): string {
  const prev = previous.trim();
  const following = next.trim();

  if (/[\p{L}]-$/u.test(prev) && STARTS_LOWERCASE.test(following)) {
    return prev.slice(0, -1) + following;
  }

  return `${prev} ${following}`;
}

// ---------------------------------------------------------------------------
// 4. Unidades → BlockNode[]
// ---------------------------------------------------------------------------

function unitsToBlocks(units: Unit[]): BlockNode[] {
  const blocks: BlockNode[] = [];

  for (let index = 0; index < units.length; index++) {
    const unit = units[index];

    switch (unit.kind) {
      case "paragraph":
        blocks.push(paragraphFromText(unit.text));
        break;

      case "heading":
        blocks.push({
          type: "heading",
          level: unit.level,
          content: textToInlineNodes(unit.text),
        });
        break;

      case "table":
        blocks.push(tableNode(unit));
        break;

      case "listItem": {
        const list = listFromRun(units, index, unit);
        if (list.list) blocks.push(list.list);
        index = list.nextIndex - 1;
        break;
      }

      case "quote": {
        const paragraphs: BlockNode[] = [];
        let nextIndex = index;
        while (nextIndex < units.length) {
          const current = units[nextIndex];
          if (current.kind !== "quote") break;
          paragraphs.push(paragraphFromText(current.text));
          nextIndex++;
        }
        blocks.push({ type: "blockquote", blocks: paragraphs });
        index = nextIndex - 1;
        break;
      }
    }
  }

  return blocks;
}

function listFromRun(
  units: Unit[],
  start: number,
  first: ListItemUnit,
): { list: ListNode | null; nextIndex: number } {
  const items: BlockNode[] = [];
  let index = start;

  while (index < units.length) {
    const unit = units[index];
    if (unit.kind !== "listItem" || unit.marker !== first.marker) break;
    if (unit.text.trim()) items.push(paragraphFromText(unit.text));
    index++;
  }

  if (items.length === 0) return { list: null, nextIndex: index };

  const list: ListNode = {
    type: "list",
    ordered: first.marker !== "bullet",
    marker: first.marker,
    depth: 0,
    items,
  };
  if (first.ordinal !== undefined) list.start = first.ordinal;

  return { list, nextIndex: index };
}

function tableNode(unit: TableUnit): TableNode {
  return {
    type: "table",
    headerRows: unit.headerRows,
    rows: unit.rows.map((row) =>
      row.map((cell): TableCellNode => ({
        blocks: cell.trim() ? [paragraphFromText(cell)] : [],
      })),
    ),
  };
}

function paragraphFromText(text: string): ParagraphNode {
  return { type: "paragraph", content: textToInlineNodes(text) };
}

// ---------------------------------------------------------------------------
// 5. Inline: texto plano + auto-detección de URLs y emails
// ---------------------------------------------------------------------------

function textToInlineNodes(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let cursor = 0;

  INLINE_LINK_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_LINK_PATTERN.exec(text)) !== null) {
    const raw = match[0];
    const trailing = raw.match(/[.,;:!?…)\]}»”’]+$/)?.[0] ?? "";
    const linkText = raw.slice(0, raw.length - trailing.length);
    if (!linkText) continue;

    if (match.index > cursor) {
      nodes.push({ type: "text", text: text.slice(cursor, match.index) });
    }

    nodes.push(linkNode(linkText));
    cursor = match.index + linkText.length;
  }

  if (cursor < text.length) {
    nodes.push({ type: "text", text: text.slice(cursor) });
  }

  return nodes.length > 0 ? nodes : [{ type: "text", text }];
}

function linkNode(linkText: string): InlineNode {
  const isEmail = linkText.includes("@") && !/^https?:\/\//i.test(linkText);
  const href = isEmail
    ? `mailto:${linkText}`
    : /^https?:\/\//i.test(linkText)
      ? linkText
      : `https://${linkText}`;

  return {
    type: "link",
    href,
    external: true,
    content: [{ type: "text", text: linkText }],
  };
}
