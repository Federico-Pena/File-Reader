import type { BlockNode, InlineNode } from "../../block.types";
import type { DocumentResult } from "litert-ocr";
import type { ExtractionPage } from "../../types";
import { pageTextToBlocks } from "./text-heuristics";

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

export function blockToText(block: BlockNode): string {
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
 * bloques derivados del texto plano de la página y estado.
 */
export function litertOcrToPages(document: DocumentResult): ExtractionPage[] {
  return document.pages.map((page) => {
    const blocks = page.status === "ok" ? pageTextToBlocks(page.text) : [];
    return {
      pageNumber: page.page,
      blocks,
      text: blocksToPlainText(blocks),
      status: page.status,
    };
  });
}
