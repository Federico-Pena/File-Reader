import type {
  BlockNode,
  HeadingLevel,
  ListNode,
  TableCellNode,
  TableNode,
} from "@/features/documents/block.types";
import { formatListMarker } from "../utils/list-markers";
import { RenderInline } from "./RenderInline";

const HEADING_TAGS: Record<
  HeadingLevel,
  "h1" | "h2" | "h3" | "h4" | "h5" | "h6"
> = {
  1: "h1",
  2: "h2",
  3: "h3",
  4: "h4",
  5: "h5",
  6: "h6",
};

const HEADING_CLASSES: Record<HeadingLevel, string> = {
  1: "scroll-mt-24 font-heading text-3xl font-semibold leading-tight tracking-tight sm:text-4xl",
  2: "scroll-mt-24 font-heading text-2xl font-semibold leading-tight tracking-tight sm:text-3xl",
  3: "scroll-mt-24 font-heading text-xl font-semibold leading-snug",
  4: "scroll-mt-24 font-heading text-lg font-semibold leading-snug",
  5: "scroll-mt-24 text-base font-semibold leading-snug",
  6: "scroll-mt-24 text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground",
};

interface RenderBlocksProps {
  blocks: BlockNode[];
  path?: string;
}

export function RenderBlocks({ blocks, path = "" }: RenderBlocksProps) {
  return (
    <>
      {blocks.map((block, index) => {
        const blockPath = path ? `${path}.${index}` : `${index}`;

        return (
          <BlockNodeView key={blockPath} block={block} path={blockPath} />
        );
      })}
    </>
  );
}

function BlockNodeView({
  block,
  path,
}: {
  block: BlockNode;
  path: string;
}) {
  switch (block.type) {
    case "heading": {
      const HeadingTag = HEADING_TAGS[block.level];
      return (
        <HeadingTag
          id={block.anchorId}
          data-speech-block-id={`block-${path}`}
          className={HEADING_CLASSES[block.level]}
        >
          <RenderInline nodes={block.content} />
        </HeadingTag>
      );
    }

    case "paragraph":
      return (
        <p data-speech-block-id={`block-${path}`} className="text-pretty">
          <RenderInline nodes={block.content} />
        </p>
      );

    case "list":
      return <ListBlock block={block} path={path} />;

    case "table":
      return <TableBlock block={block} path={path} />;

    case "blockquote":
      return (
        <blockquote className="space-y-3 border-l-4 border-primary/40 pl-4 text-muted-foreground italic">
          <RenderBlocks blocks={block.blocks} path={path} />
        </blockquote>
      );

    case "code":
      return (
        <pre
          data-speech-block-id={`block-${path}`}
          className="overflow-x-auto rounded-xl border border-border bg-secondary/60 p-4 font-mono text-sm leading-6"
        >
          <code className={block.lang ? `language-${block.lang}` : undefined}>
            {block.text}
          </code>
        </pre>
      );

    case "math":
      return (
        <div
          data-speech-block-id={`block-${path}`}
          className="overflow-x-auto whitespace-pre-wrap rounded-xl border border-border bg-secondary/40 px-4 py-3 font-mono text-sm leading-6"
        >
          {block.latex}
        </div>
      );

    case "rule":
      return <hr className="border-border" />;

    case "footnote":
      return (
        <aside
          id={block.noteId || undefined}
          className="scroll-mt-24 space-y-2 rounded-xl border border-border bg-secondary/30 px-4 py-3 text-sm leading-6 text-muted-foreground"
        >
          <RenderBlocks blocks={block.blocks} path={path} />
        </aside>
      );

    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}

function ListBlock({ block, path }: { block: ListNode; path: string }) {
  const start = block.start ?? 1;

  const items = block.items.map((item, index) => {
    const itemPath = `${path}.${index}`;

    if (item.type === "list") {
      return (
        <li key={itemPath} className="list-none pl-6">
          <ListBlock block={item} path={itemPath} />
        </li>
      );
    }

    const ordinalOffset = block.items
      .slice(0, index)
      .filter((previous) => previous.type !== "list").length;
    const marker = formatListMarker(block.marker, start + ordinalOffset);

    return (
      <li key={itemPath} className="flex list-none gap-3">
        <span
          aria-hidden="true"
          data-speech-block-id={`marker-${itemPath}`}
          data-speech-marker="true"
          className="min-w-7 shrink-0 select-none text-right text-muted-foreground tabular-nums"
        >
          {marker}
        </span>
        <div className="min-w-0 flex-1">
          <BlockNodeView block={item} path={itemPath} />
        </div>
      </li>
    );
  });

  if (block.ordered) {
    return (
      <ol start={block.start ?? 1} className="space-y-2">
        {items}
      </ol>
    );
  }

  return <ul className="space-y-2">{items}</ul>;
}

function TableBlock({ block, path }: { block: TableNode; path: string }) {
  const headerRows = Math.min(block.headerRows ?? 0, block.rows.length);
  const headRows = block.rows.slice(0, headerRows);
  const bodyRows = block.rows.slice(headerRows);

  const renderRows = (
    rows: TableCellNode[][],
    isHeader: boolean,
    rowOffset: number,
  ) =>
    rows.map((row, rowIndex) => {
      const actualRowIndex = rowOffset + rowIndex;

      return (
        <tr key={actualRowIndex}>
          {row.map((cell, cellIndex) => {
            const CellTag = isHeader ? "th" : "td";
            const cellPath = `${path}.${actualRowIndex}.${cellIndex}`;

            return (
              <CellTag
                key={cellPath}
                colSpan={cell.colSpan}
                rowSpan={cell.rowSpan}
                scope={isHeader ? "col" : undefined}
                className={`border border-border px-3 py-2 align-top ${
                  isHeader ? "bg-secondary/70 font-semibold" : ""
                }`}
              >
                <div className="space-y-1.5">
                  <RenderBlocks blocks={cell.blocks} path={cellPath} />
                </div>
              </CellTag>
            );
          })}
        </tr>
      );
    });

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-[0.95em] leading-6">
        {headRows.length > 0 && (
          <thead>{renderRows(headRows, true, 0)}</thead>
        )}
        {bodyRows.length > 0 && (
          <tbody>{renderRows(bodyRows, false, headerRows)}</tbody>
        )}
      </table>
    </div>
  );
}
