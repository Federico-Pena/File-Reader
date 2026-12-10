import type { Format } from "@firecrawl/anydoc-wasm";

export interface PageRange {
  from: number;
  to?: number;
}
export interface FileDropzoneProps {
  onSubmit: (file: File, pageRange: PageRange, type: Format) => void;
  loading?: boolean;
}

/** Cómo se leyó una página: la capa de texto del PDF o OCR. */
export type ExtractionEngine = "layer" | "ocr";

/** Una página del documento extraído. */
export interface ExtractionPage {
  /** Número de página (1-based). */
  pageNumber: number;
  /** Markdown de la página (títulos, listas, tablas); "" si no hay texto. */
  markdown: string;
  /** Texto plano de la página; "" si no hay texto. */
  text: string;
  /** Cómo se leyó la página; null en formatos de oficina. */
  engine: ExtractionEngine | null;
  /** 'ok' = se encontró texto; 'empty' = no había nada; 'failed' = error. */
  status: "ok" | "empty" | "failed";
}

export interface ExtractionResult {
  pages: ExtractionPage[];
  /** Texto de todas las páginas, unidas por líneas en blanco. */
  allText: string;
}

/** Progreso que reporta el motor de extracción (solo PDF: descarga de modelos y OCR). */
export interface ExtractionProgress {
  stage: "loading-model" | "recognizing";
  /** 0-1 cuando el motor lo reporta; null si no. */
  progress: number | null;
  /** Bytes cargados en el paso de descarga actual. */
  loaded?: number;
  /** Total de bytes del paso de descarga actual. */
  total?: number;
  /** Mensaje del motor (avisos, fallbacks). */
  message?: string;
}
