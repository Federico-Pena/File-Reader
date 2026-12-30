import type { InlineNode } from "@/features/documents/block.types";

interface RenderInlineProps {
  nodes: InlineNode[];
}

export function RenderInline({ nodes }: RenderInlineProps) {
  return (
    <>
      {nodes.map((node, index) => (
        <InlineNodeView key={index} node={node} />
      ))}
    </>
  );
}

function InlineNodeView({ node }: { node: InlineNode }) {
  switch (node.type) {
    case "text":
      return node.text;

    case "strong":
      return (
        <strong>
          <RenderInline nodes={node.content} />
        </strong>
      );

    case "em":
      return (
        <em>
          <RenderInline nodes={node.content} />
        </em>
      );

    case "strike":
      return (
        <s>
          <RenderInline nodes={node.content} />
        </s>
      );

    case "code":
      return (
        <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[0.88em] text-foreground">
          <RenderInline nodes={node.content} />
        </code>
      );

    case "link": {
      const content = node.content?.length ? (
        <RenderInline nodes={node.content} />
      ) : (
        node.href
      );
      if (!node.href) return <>{content}</>;

      const isExternal =
        node.external === true || /^https?:\/\//i.test(node.href);

      return (
        <a
          href={node.href}
          target={isExternal ? "_blank" : undefined}
          rel={isExternal ? "noopener noreferrer" : undefined}
          className="wrap-break-word text-primary underline decoration-primary/40 underline-offset-2 transition-colors hover:decoration-primary"
        >
          {content}
        </a>
      );
    }

    case "image": {
      if (!node.src) return null;
      return (
        <img
          src={node.src}
          alt={node.alt ?? ""}
          loading="lazy"
          className="my-2 inline-block h-auto max-w-full rounded-lg align-middle"
        />
      );
    }

    case "anchor":
      if (!node.id) return null;
      return <span id={node.id} className="scroll-mt-24" aria-hidden="true" />;

    case "noteRef":
      if (!node.noteId) return null;
      return (
        <sup className="ml-0.5 text-[0.72em] leading-none">
          <a
            href={`#${node.noteId}`}
            aria-label="Ir a la nota"
            className="rounded px-0.5 font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
          >
            [nota]
          </a>
        </sup>
      );

    case "lineBreak":
      return <br />;

    case "math":
      return <span className="font-mono text-[0.92em]">{node.latex}</span>;

    case "checkbox":
      return (
        <input
          type="checkbox"
          checked={node.checked ?? false}
          readOnly
          aria-label="Casilla"
          className="mr-1 inline-block size-4 translate-y-px accent-primary"
        />
      );

    default: {
      const exhaustive: never = node;
      return exhaustive;
    }
  }
}
