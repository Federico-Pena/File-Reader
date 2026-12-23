import type {
  BlockNode,
  HeadingNode,
  ParagraphNode,
  ListNode,
  TableNode,
  TableCellNode,
  HeadingLevel,
  ListMarker,
  InlineNode,
  FootnoteNode,
  CodeBlockNode,
} from "../../block.types";
import type {
  DocBlock,
  DocumentResult,
  DocTable,
  PageResult,
} from "litert-ocr";
import type { ExtractionPage } from "../../types";
import { parseMarker, stripMarker } from "./markers";

export interface WalkOptions {
  /**
   * `headerRows` de cada tabla. 'auto' (defecto): heurística — la primera fila
   * cuenta como encabezado si sus celdas son notablemente más cortas que las
   * del resto. Un número fija el valor para todas las tablas.
   */
  headerRows?: "auto" | number;
  /** Tolerancia en px para agrupar profundidades de lista por indentación (defecto 8). */
  depthTolerance?: number;
}

const DEFAULTS = { headerRows: "auto" as const, depthTolerance: 8 };

function textNode(text: string): InlineNode {
  return { type: "text", text };
}

function clampLevel(level: number | undefined): HeadingLevel {
  const n = Math.trunc(level ?? 1);
  return Math.min(6, Math.max(1, n)) as HeadingLevel;
}

function paragraphFromText(text: string): ParagraphNode {
  return { type: "paragraph", content: [textNode(text)] };
}

function headingNode(b: DocBlock): HeadingNode {
  return {
    type: "heading",
    level: clampLevel(b.level),
    content: [textNode(b.text)],
  };
}

function footnoteNode(b: DocBlock, noteId: string): FootnoteNode {
  return { type: "footnote", noteId, blocks: [paragraphFromText(b.text)] };
}

function codeBlockNode(b: DocBlock): CodeBlockNode {
  return { type: "code", text: b.text };
}

// --- listas -----------------------------------------------------------------

/**
 * Profundidad de anidamiento de cada ítem según la indentación (x0 del bbox):
 * los x0 se ordenan y se agrupan en cúmulos con tolerancia; el índice de cúmulo
 * es la profundidad.
 */
function clusterDepths(xs: number[], tolerance: number): number[] {
  const depthOf = new Array<number>(xs.length).fill(0);
  const order = xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b]);
  const reps: number[] = [];
  let cluster = -1;
  for (const i of order) {
    if (reps.length === 0 || xs[i] - reps[reps.length - 1] > tolerance) {
      reps.push(xs[i]);
      cluster++;
    }
    depthOf[i] = cluster;
  }
  return depthOf;
}

/** Construye el `ListNode` (posiblemente con listas anidadas) de una racha de ítems. */
function buildList(run: DocBlock[], depths: number[], depth: number): ListNode {
  const first = parseMarker(run[0].text);
  const marker: ListMarker = first?.marker ?? "bullet";
  const node: ListNode = {
    type: "list",
    ordered: marker !== "bullet",
    marker,
    depth,
    items: [],
  };
  if (marker !== "bullet" && first?.value !== undefined)
    node.start = first.value;

  const base = depths[0];
  let i = 0;
  while (i < run.length) {
    if (depths[i] - base <= 0) {
      node.items.push(paragraphFromText(stripMarker(run[i].text)));
      i++;
    } else {
      // Ítems más indentados: una lista anidada como ítem del padre.
      const subRun: DocBlock[] = [];
      const subDepths: number[] = [];
      while (i < run.length && depths[i] - base > 0) {
        subRun.push(run[i]);
        subDepths.push(depths[i]);
        i++;
      }
      node.items.push(buildList(subRun, subDepths, depth + 1));
    }
  }
  return node;
}

// --- tablas ---------------------------------------------------------------------

/** Heurística de `headerRows`: la primera fila si sus celdas son mucho más cortas. */
function guessHeaderRows(rows: string[][]): number {
  if (rows.length < 2) return 0;
  const meanLen = (rs: string[][]): number => {
    const cells = rs.flat();
    return cells.length === 0
      ? 0
      : cells.reduce((a, c) => a + c.length, 0) / cells.length;
  };
  return meanLen([rows[0]]) <= meanLen(rows.slice(1)) * 0.6 ? 1 : 0;
}

function tableNode(
  table: DocTable | undefined,
  options: Required<WalkOptions>,
): TableNode {
  const rows = table?.rows ?? [];
  const headerRows =
    options.headerRows === "auto" ? guessHeaderRows(rows) : options.headerRows;
  const node: TableNode = {
    type: "table",
    headerRows,
    rows: rows.map((row) =>
      row.map((cell): TableCellNode => ({ blocks: [paragraphFromText(cell)] })),
    ),
  };
  return node;
}

// --- paseo principal ----------------------------------------------------------------

function blockNode(
  b: DocBlock,
  page: PageResult,
  options: Required<WalkOptions>,
  noteId: string,
): BlockNode {
  switch (b.type) {
    case "heading":
      return headingNode(b);
    case "paragraph":
      return paragraphFromText(b.text);
    case "table":
      return tableNode(page.tables[b.table ?? -1], options);
    default: {
      // `role` solo existe con el modelo de layout (aún sin publicar):
      // se mapea lo que aparezca, por si acaso.
      if (b.role === "footnote") return footnoteNode(b, noteId);
      if (b.role === "code") return codeBlockNode(b);
      return paragraphFromText(b.text);
    }
  }
}

/** Pasea una página: `DocBlock[]` → `BlockNode[]` (orden de lectura). */
export function pageToBlocks(
  page: PageResult,
  options: WalkOptions = {},
): BlockNode[] {
  const opts: Required<WalkOptions> = { ...DEFAULTS, ...options };
  const out: BlockNode[] = [];
  let run: DocBlock[] = [];
  const flushList = (): void => {
    if (run.length === 0) return;
    out.push(
      buildList(
        run,
        clusterDepths(
          run.map((b) => b.bbox[0]),
          opts.depthTolerance,
        ),
        0,
      ),
    );
    run = [];
  };
  for (const b of page.blocks) {
    if (b.type === "list_item") {
      run.push(b);
      continue;
    }
    flushList();
    out.push(blockNode(b, page, opts, `fn-p${page.page}-${out.length}`));
  }
  flushList();
  return out;
}

/** Texto plano de un inline, aplanando los estilos que envuelven contenido. */
function inlineToText(nodes: InlineNode[]): string {
  let out = "";
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        out += node.text;
        break;
      case "strong":
      case "em":
      case "strike":
      case "code":
        out += inlineToText(node.content);
        break;
      case "link":
        out += node.content ? inlineToText(node.content) : (node.href ?? "");
        break;
      case "image":
        out += node.alt ?? "";
        break;
      case "lineBreak":
        out += "\n";
        break;
      case "math":
        out += node.latex;
        break;
      case "anchor":
      case "noteRef":
      case "checkbox":
        break;
    }
  }
  return out;
}

function blockToText(block: BlockNode): string {
  switch (block.type) {
    case "heading":
    case "paragraph":
      return inlineToText(block.content);
    case "list":
      return block.items
        .map(blockToText)
        .filter((s) => s.trim().length > 0)
        .join("\n");
    case "table":
      return block.rows
        .map((row) =>
          row.map((cell) => blocksToPlainText(cell.blocks)).join("\t"),
        )
        .join("\n");
    case "blockquote":
    case "footnote":
      return blocksToPlainText(block.blocks);
    case "code":
      return block.text;
    case "math":
      return block.latex;
    case "rule":
      return "";
  }
}

/** Deriva el texto plano de los bloques normalizados (contrato de `ExtractionPage`). */
export function blocksToPlainText(blocks: BlockNode[]): string {
  return blocks
    .map(blockToText)
    .filter((s) => s.trim().length > 0)
    .join("\n\n");
}

/**
 * Pasea un documento completo: una `ExtractionPage` por página, con su número,
 * bloques normalizados, texto plano derivado de esos bloques y estado.
 */
export function litertOcrToPages(
  document: DocumentResult,
  options: WalkOptions = {},
): ExtractionPage[] {
  return document.pages.map((page) => {
    const blocks = pageToBlocks(page, options);
    return {
      pageNumber: page.page,
      blocks,
      text: blocksToPlainText(blocks),
      status: page.status,
    };
  });
}
