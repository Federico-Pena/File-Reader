import type { Format } from "@firecrawl/anydoc-wasm";
import type { BlockNode } from "./block.types";

export interface PageRange {
  from: number;
  to?: number;
}
export interface FileDropzoneProps {
  onSubmit: (file: File, pageRange: PageRange, type: Format) => void;
  loading?: boolean;
}

/** Una página del documento extraído. */
export interface ExtractionPage {
  /** Número de página (1-based). */
  pageNumber: number;
  /** Bloques normalizados de la página. */
  blocks: BlockNode[];
  /** Texto plano derivado de `blocks`. */
  text: string;
  /** 'ok' = se encontró texto; 'empty' = no había nada; 'failed' = error. */
  status: "ok" | "empty" | "failed";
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

export type DocumentMetaData = {
  id: string;
  name: string;
  format: Format;
};

/** Posición de lectura guardada para un documento. */
export interface ReadingProgress {
  /** `pageNumber` de la página (el de `ExtractionPage`, no el índice del array). */
  pageNumber: number;
  /** Índice 0-based de la palabra dentro de la página. */
  wordIndex: number;
}

/** Asset binario embebido en el documento (p. ej. una imagen de anydoc). */
export interface DocumentAsset {
  assetId: number;
  mediaType: string;
  blob: Blob;
}

/** Resultado completo de una extracción: páginas normalizadas + assets. */
export interface ExtractionResult {
  pages: ExtractionPage[];
  assets: DocumentAsset[];
}
