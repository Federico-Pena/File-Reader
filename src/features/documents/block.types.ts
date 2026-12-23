/**
 * Modelo simple de documento para renderizar HTML con React.
 *
 * Superficie final: `BlockNode` (bloques) e `InlineNode` (contenido en
 * línea). Todo lo que trae el `Document` crudo de `toDocument()` vive dentro
 * de esos dos tipos — no hay tipos sueltos de Document/Note/Asset/Style:
 *
 * - **notes** → bloques `footnote` (cada nota es un bloque con su `noteId`;
 *   la referencia en el texto es el inline `noteRef`).
 * - **assets** → el `src` de cada imagen ya viene resuelto a URL (blob:/
 *   data:/http…) en el momento de normalizar. Sin `src` la imagen está rota
 *   y chau: el renderer no conoce el concepto "asset".
 * - **estilos de texto** (bold/italic/strike/code) → elementos inline
 *   `strong` / `em` / `strike` / `code`, anidados como en HTML, en vez de
 *   un objeto `marks`.
 * - **tablas** → matriz de celdas con `colSpan`/`rowSpan`; sin `kind`.
 * - **listas** → `depth` explícito para renderizar sin recursión; el
 *   marcador literal (p. ej. `1-a)`) vive en `ListMarker`.
 * - **links** → `href` pelado (+ `external?` para decidir `target`); sin
 *   el union `LinkTargetKind` de la librería.
 */

// ---------------------------------------------------------------------------
// Primitivos
// ---------------------------------------------------------------------------

/** Nivel de encabezado, 1–6 (equivale a `<h1>`–`<h6>`). */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Marcador de una lista. Además de las seis familias, admite texto literal
 * (p. ej. `"1-a)"`) cuando el marcador no se puede derivar del tipo y la
 * posición — así el `markerLabel` crudo vive acá, no en un campo aparte.
 */
export type ListMarker =
  | "bullet"
  | "decimal"
  | "lowerAlpha"
  | "upperAlpha"
  | "lowerRoman"
  | "upperRoman"
  | (string & {});

// ---------------------------------------------------------------------------
// InlineNode — contenido en línea (párrafos, celdas, headings…)
// ---------------------------------------------------------------------------

/** Texto plano. El formato vive en los elementos que lo envuelven. */
interface TextNode {
  type: "text";
  text: string;
}

/** `<strong>` / `<b>`. Envuelve lo que formatee el run crudo. */
interface StrongNode {
  type: "strong";
  content: InlineNode[];
}

/** `<em>` / `<i>`. */
interface EmNode {
  type: "em";
  content: InlineNode[];
}

/** `<s>` / `<del>` (tachado). */
interface StrikeNode {
  type: "strike";
  content: InlineNode[];
}

/** `<code>` (código inline). */
interface CodeNode {
  type: "code";
  content: InlineNode[];
}

/**
 * Hipervínculo. `href` pelado: el renderer decide cómo abrirlo (un href que
 * empieza con `#` es ancla interna; el resto, externo → `target="_blank"`).
 * `external` es azúcar opcional para ese mismo caso.
 */
interface LinkNode {
  type: "link";
  href: string;
  external?: boolean;
  content?: InlineNode[];
}

/**
 * Imagen. `src` ya viene resuelto (URL externa, blob: o data: creado al
 * normalizar). Sin `src` está rota y chau: no hay union que resolver.
 */
interface ImageNode {
  type: "image";
  src?: string;
  alt?: string;
}

/** Marcador de ancla interno (ancho cero). */
interface AnchorNode {
  type: "anchor";
  id: string;
}

/** Referencia a una nota (apunta al bloque `footnote` con ese `noteId`). */
interface NoteRefNode {
  type: "noteRef";
  noteId: string;
}

/** Salto de línea forzado (`<br>`). */
interface LineBreakNode {
  type: "lineBreak";
}

/** Fórmula (LaTeX sin delimitadores). Sirve inline y en bloque. */
interface MathNode {
  type: "math";
  latex: string;
}

/** Casilla de verificación. */
interface CheckboxNode {
  type: "checkbox";
  checked?: boolean;
}

/** Todo el contenido en línea del modelo. */
export type InlineNode =
  | TextNode
  | StrongNode
  | EmNode
  | StrikeNode
  | CodeNode
  | LinkNode
  | ImageNode
  | AnchorNode
  | NoteRefNode
  | LineBreakNode
  | MathNode
  | CheckboxNode;

/** Union de literales `type` de los inlines. */
type InlineType = InlineNode["type"];

/** Extrae la variante de `InlineNode` para un `type` dado. */
type InlineOf<T extends InlineType> = Extract<InlineNode, { type: T }>;

// ---------------------------------------------------------------------------
// BlockNode — bloques (nivel superior, y anidados en listas/celdas/notas)
// ---------------------------------------------------------------------------

/** Encabezado. Los anchors del documento vienen como `AnchorNode` inline. */
export interface HeadingNode {
  type: "heading";
  level: HeadingLevel;
  anchorId?: string;
  content: InlineNode[];
}

/** Párrafo. */
export interface ParagraphNode {
  type: "paragraph";
  content: InlineNode[];
}

/**
 * Lista. `depth` es la profundidad de anidamiento (0 = raíz): el renderer
 * la usa para indentar sin recursión. `items` son bloques (normalmente un
 * párrafo por ítem); una lista anida otras listas dentro de sus ítems.
 */
export interface ListNode {
  type: "list";
  /** Azúcar: `marker !== 'bullet'`. */
  ordered: boolean;
  marker: ListMarker;
  /** Ordinal desde el que cuenta el primer ítem (normalmente 1). */
  start?: number;
  /** Profundidad de anidamiento (0 = raíz). */
  depth: number;
  items: BlockNode[];
}

/** Celda de tabla (los merges viven en `colSpan`/`rowSpan`). */
export interface TableCellNode {
  colSpan?: number;
  rowSpan?: number;
  blocks: BlockNode[];
}

/** Tabla: matriz de celdas apta para recorrer con `<tr>`/`<td>`. */
export interface TableNode {
  type: "table";
  /** Cantidad de filas de encabezado al inicio (0 = sin encabezado). */
  headerRows?: number;
  rows: TableCellNode[][];
}

/** Cita en bloque. */
interface QuoteNode {
  type: "blockquote";
  blocks: BlockNode[];
}

/** Bloque de código. `lang` viene `undefined` desde DOCX en 0.2.5. */
export interface CodeBlockNode {
  type: "code";
  text: string;
  lang?: string;
}

/** Separador horizontal / regla. */
interface RuleNode {
  type: "rule";
}

/**
 * Nota (al pie o final) unificada como bloque. La referencia en el texto es
 * el inline `noteRef` con este mismo `noteId`.
 */
export interface FootnoteNode {
  type: "footnote";
  noteId: string;
  blocks: BlockNode[];
}

/** Todo lo que es bloque del modelo. */
export type BlockNode =
  | HeadingNode
  | ParagraphNode
  | ListNode
  | TableNode
  | QuoteNode
  | CodeBlockNode
  | MathNode
  | RuleNode
  | FootnoteNode;

/** Union de literales `type` de los bloques. */
type BlockType = BlockNode["type"];

/** Extrae la variante de `BlockNode` para un `type` dado. */
type BlockOf<T extends BlockType> = Extract<BlockNode, { type: T }>;
