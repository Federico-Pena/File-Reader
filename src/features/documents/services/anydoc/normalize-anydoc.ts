/**
 * Normalizer: raw `Document` from `toDocument()` (anydoc 0.2.5) →
 * `BlockNode[]` of the simple model in `types.ts`.
 *
 * Designed to run in the browser (and in Node too). Zero runtime
 * dependencies: only `import type`, so it can be copied as-is into any
 * project. The only environment APIs it touches are `Blob`,
 * `URL.createObjectURL` and `btoa`, always through `globalThis` (the
 * `tsconfig` loads neither DOM nor @types/node).
 *
 * What it does:
 *
 * - **Text styles**: every run with a `style` is wrapped in
 *   `strong`/`em`/`strike`/`code` (nested `strong > em > strike > code`) and
 *   adjacent runs with the same style signature are merged.
 * - **Assets**: every embedded image is resolved to a URL (`blob:` by
 *   default; `data:` as fallback), once per asset (cached by id). If the
 *   asset is missing or the source is `unavailable`, the image is left
 *   without `src` (broken).
 * - **Tables**: the grid is flattened: each row keeps only the `origin`
 *   cells (with `colSpan`/`rowSpan`); `covered` slots are dropped because in
 *   HTML they do not exist as `<td>`.
 * - **Notes**: raw footnotes and endnotes are flattened into `footnote`
 *   blocks at the end of the document, with their `noteId`.
 * - **Lists**: explicit `depth` = number of enclosing lists.
 * - **Links**: `anchor` → `#${value}`; `external` → value + `external: true`;
 *   `relative` → bare value.
 *
 * Known limitation: the raw document carries a per-item `markerLabel` (e.g.
 * `1-a)`), but the model only has one `marker` per list; those literal
 * labels are not represented (the renderer derives `a) b) c)` from the
 * family and position).
 */
import type {
  Asset,
  Block,
  Document,
  ImageSource,
  Inline,
  List,
  Style,
  Table,
} from "@firecrawl/anydoc-wasm";
import type {
  BlockNode,
  FootnoteNode,
  HeadingLevel,
  InlineNode,
  ListNode,
  TableCellNode,
  TableNode,
} from "../../block.types";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface NormalizeOptions {
  /**
   * How to turn each embedded asset's bytes into a URL:
   * - `'auto'` (default): `blob:` if the environment has `Blob` +
   *   `URL.createObjectURL` (browser, Node); otherwise a base64 data URL.
   * - `'blob'`: force `blob:` (throws if the environment does not support it).
   * - `'data'`: base64 data URL (no blobs to revoke; handy for SSR/tests).
   */
  assetUrls?: "auto" | "blob" | "data";
  /**
   * Full override for asset resolution: receives the raw `Asset` and returns
   * the image `src` (or `undefined` to leave it broken).
   */
  resolveAssetUrl?: (asset: Asset) => string | undefined;
}

// ---------------------------------------------------------------------------
// Environment (browser / Node) without relying on DOM types
// ---------------------------------------------------------------------------

interface Environment {
  Blob?: new (parts: Uint8Array[], options?: { type?: string }) => unknown;
  createObjectURL?: (blob: unknown) => string;
  btoa?: (binary: string) => string;
}

function readEnvironment(): Environment {
  const g = globalThis as unknown as {
    Blob?: Environment["Blob"];
    URL?: { createObjectURL?: (blob: unknown) => string };
    btoa?: (binary: string) => string;
  };
  return {
    Blob: typeof g.Blob === "function" ? g.Blob : undefined,
    createObjectURL:
      typeof g.URL?.createObjectURL === "function"
        ? g.URL.createObjectURL.bind(g.URL)
        : undefined,
    btoa: typeof g.btoa === "function" ? g.btoa.bind(g) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Asset resolution → URL
// ---------------------------------------------------------------------------

function createAssetResolver(
  assets: Asset[],
  opts: NormalizeOptions,
): (assetId: number) => string | undefined {
  const byId = new Map<number, Asset>();
  for (const asset of assets) byId.set(asset.id, asset);

  // The URL is computed once per asset: repeated images share their src (and
  // a single blob URL to revoke).
  const cache = new Map<number, string | undefined>();
  const env = opts.resolveAssetUrl ? undefined : readEnvironment();

  function toDataUrl(asset: Asset): string {
    const btoa = env?.btoa;
    if (!btoa)
      throw new Error(
        "toSimpleDocument: environment has no btoa() for data URLs",
      );
    let binary = "";
    const data = asset.data;
    const CHUNK = 0x8000; // spreading this many bytes into fromCharCode is stack-safe
    for (let i = 0; i < data.length; i += CHUNK) {
      binary += String.fromCharCode(...data.subarray(i, i + CHUNK));
    }
    return `data:${asset.mediaType};base64,${btoa(binary)}`;
  }

  return (assetId) => {
    if (cache.has(assetId)) return cache.get(assetId);

    const asset = byId.get(assetId);
    let url: string | undefined;

    if (!asset) {
      url = undefined; // dangling reference: broken image
    } else if (opts.resolveAssetUrl) {
      url = opts.resolveAssetUrl(asset);
    } else {
      const mode = opts.assetUrls ?? "auto";
      const canBlob =
        env?.Blob !== undefined && env.createObjectURL !== undefined;
      const useBlob = mode === "blob" || (mode === "auto" && canBlob);

      if (useBlob) {
        if (!canBlob) {
          throw new Error(
            `toSimpleDocument: assetUrls='${mode}' requires Blob and URL.createObjectURL in the environment`,
          );
        }
        const blob = new env!.Blob!([asset.data], { type: asset.mediaType });
        url = env!.createObjectURL!(blob);
      } else {
        url = toDataUrl(asset);
      }
    }

    cache.set(assetId, url);
    return url;
  };
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/**
 * Converts a raw anydoc `Document` into the list of `BlockNode` of the simple
 * model, ready to render with React.
 */
export function anyDocToBlockNode(
  raw: Document,
  opts: NormalizeOptions = {},
): BlockNode[] {
  const ctx: Context = {
    resolveAsset: createAssetResolver(raw.assets ?? [], opts),
  };

  const body = convertBlocks(raw.blocks ?? [], ctx, 0);

  // Notes (footnotes and endnotes unified): one `footnote` block per note, at
  // the end of the document. The renderer places them using their `noteId`.
  const notes: FootnoteNode[] = (raw.notes ?? []).map((note) => ({
    type: "footnote",
    noteId: note.id,
    blocks: convertBlocks(note.blocks ?? [], ctx, 0),
  }));

  return [...body, ...notes];
}

interface Context {
  resolveAsset: (assetId: number) => string | undefined;
}

// ---------------------------------------------------------------------------
// Blocks
// ---------------------------------------------------------------------------

function convertBlocks(
  blocks: Block[],
  ctx: Context,
  depth: number,
): BlockNode[] {
  return blocks.map((block) => convertBlock(block, ctx, depth));
}

function convertBlock(block: Block, ctx: Context, depth: number): BlockNode {
  switch (block.kind) {
    case "heading":
      return {
        type: "heading",
        level: validLevel(block.level),
        ...(block.anchor ? { anchorId: block.anchor } : {}),
        content: convertInlines(block.content ?? [], ctx),
      };

    case "paragraph":
      return {
        type: "paragraph",
        content: convertInlines(block.content ?? [], ctx),
      };

    case "list":
      return convertList(
        block.list ?? { marker: "bullet", start: 1, items: [] },
        ctx,
        depth,
      );

    case "table":
      return convertTable(
        block.table ?? { grid: [], headerRows: 0, kind: "data" },
        ctx,
        depth,
      );

    case "blockQuote":
      return {
        type: "blockquote",
        blocks: convertBlocks(block.blocks ?? [], ctx, depth),
      };

    case "codeBlock":
      return {
        type: "code",
        text: block.text ?? "",
        ...(block.lang !== undefined ? { lang: block.lang } : {}),
      };

    case "rule":
      return { type: "rule" };

    case "math":
      return { type: "math", latex: block.text ?? "" };

    default: {
      const exhaustive: never = block.kind;
      throw new Error(
        `toSimpleDocument: unknown block kind: ${String(exhaustive)}`,
      );
    }
  }
}

function validLevel(level: number | undefined): HeadingLevel {
  const n = Math.trunc(level ?? 1);
  return (n < 1 ? 1 : n > 6 ? 6 : n) as HeadingLevel;
}

function convertList(list: List, ctx: Context, depth: number): ListNode {
  // `depth` = enclosing lists: items are converted with depth + 1, so a list
  // nested inside an item comes out at the next depth. Cells and quotes do not
  // add depth (they pass the current one through).
  return {
    type: "list",
    ordered: list.marker !== "bullet",
    marker: list.marker,
    start: list.start,
    depth,
    items: list.items.flatMap((item) =>
      convertBlocks(item.blocks ?? [], ctx, depth + 1),
    ),
  };
}

function convertTable(table: Table, ctx: Context, depth: number): TableNode {
  const rows: TableCellNode[][] = table.grid.map((row) =>
    row.flatMap((slot) => {
      // Only `origin` cells exist as <td>; `covered` slots are merge gaps that
      // the renderer resolves using the origin's colSpan/rowSpan.
      if (slot.kind !== "origin" || !slot.cell) return [];
      const cell: TableCellNode = {
        ...(slot.cell.colSpan > 1 ? { colSpan: slot.cell.colSpan } : {}),
        ...(slot.cell.rowSpan > 1 ? { rowSpan: slot.cell.rowSpan } : {}),
        blocks: convertBlocks(slot.cell.blocks ?? [], ctx, depth),
      };
      return [cell];
    }),
  );

  return {
    type: "table",
    ...(table.headerRows > 0 ? { headerRows: table.headerRows } : {}),
    rows,
  };
}

// ---------------------------------------------------------------------------
// Inlines
// ---------------------------------------------------------------------------

// Style bitmask: bold=1, italic=2, strike=4, code=8.
const BOLD = 1;
const ITALIC = 2;
const STRIKE = 4;
const CODE = 8;

function styleSignature(style: Style | undefined): number {
  if (!style) return 0;
  return (
    (style.bold ? BOLD : 0) |
    (style.italic ? ITALIC : 0) |
    (style.strike ? STRIKE : 0) |
    (style.code ? CODE : 0)
  );
}

/**
 * Wraps a text with the style elements of its signature, from outermost to
 * innermost: `strong > em > strike > code`.
 */
function wrapText(text: string, signature: number): InlineNode {
  let node: InlineNode = { type: "text", text };
  if (signature & CODE) node = { type: "code", content: [node] };
  if (signature & STRIKE) node = { type: "strike", content: [node] };
  if (signature & ITALIC) node = { type: "em", content: [node] };
  if (signature & BOLD) node = { type: "strong", content: [node] };
  return node;
}

function convertInlines(inlines: Inline[], ctx: Context): InlineNode[] {
  const output: InlineNode[] = [];

  // Accumulator for adjacent text runs with the same style signature: they
  // are merged into a single wrapped node. Any other inline flushes it.
  let pending: { signature: number; text: string } | null = null;

  const flush = () => {
    if (pending && pending.text !== "") {
      output.push(wrapText(pending.text, pending.signature));
    }
    pending = null;
  };

  for (const inline of inlines) {
    if (inline.kind === "text") {
      const signature = styleSignature(inline.style);
      const text = inline.text ?? "";
      if (pending && pending.signature === signature) {
        pending.text += text;
      } else {
        flush();
        pending = { signature, text };
      }
      continue;
    }
    flush();
    output.push(convertInline(inline, ctx));
  }
  flush();

  return output;
}

function convertInline(inline: Inline, ctx: Context): InlineNode {
  switch (inline.kind) {
    case "text":
      // Normally absorbed by the accumulator in `convertInlines`; kept for
      // exhaustiveness and direct calls.
      return wrapText(inline.text ?? "", styleSignature(inline.style));

    case "link":
      return convertLink(inline, ctx);

    case "image": {
      const src = resolveSrc(inline.source, ctx);
      return {
        type: "image",
        ...(src !== undefined ? { src } : {}),
        ...(inline.alt !== undefined ? { alt: inline.alt } : {}),
      };
    }

    case "anchor":
      return { type: "anchor", id: inline.anchor ?? "" };

    case "noteRef":
      return { type: "noteRef", noteId: inline.noteId ?? "" };

    case "lineBreak":
      return { type: "lineBreak" };

    case "math":
      return { type: "math", latex: inline.text ?? "" };

    case "checkbox":
      return {
        type: "checkbox",
        ...(inline.checked !== undefined ? { checked: inline.checked } : {}),
      };

    default: {
      const exhaustive: never = inline.kind;
      throw new Error(
        `toSimpleDocument: unknown inline kind: ${String(exhaustive)}`,
      );
    }
  }
}

function convertLink(inline: Inline, ctx: Context): InlineNode {
  const target = inline.target;
  let href = "";
  let external = false;

  if (target) {
    if (target.kind === "anchor") {
      // Internal anchor: `#id` so the renderer can tell it from an external link.
      href = `#${target.value}`;
    } else {
      href = target.value;
      external = target.kind === "external";
    }
  }

  const content = inline.content
    ? convertInlines(inline.content, ctx)
    : undefined;

  return {
    type: "link",
    href,
    ...(external ? { external: true } : {}),
    ...(content && content.length > 0 ? { content } : {}),
  };
}

function resolveSrc(
  source: ImageSource | undefined,
  ctx: Context,
): string | undefined {
  if (!source) return undefined;
  switch (source.kind) {
    case "external":
      return source.url;
    case "asset":
      return source.assetId === undefined
        ? undefined
        : ctx.resolveAsset(source.assetId);
    case "unavailable":
      return undefined;
    default: {
      const exhaustive: never = source.kind;
      return exhaustive;
    }
  }
}
