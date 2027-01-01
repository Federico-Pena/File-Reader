import type { Format } from "@firecrawl/anydoc-wasm";
import type { LoggerMessage } from "litert-ocr";
import { AppError } from "@/app/errors/app-error";

import type {
  DocumentAsset,
  ExtractionProgress,
  ExtractionResult,
  PageRange,
} from "../types";
import { createAssetRef } from "../utils/document-assets";
import { anyDocToBlockNode } from "./anydoc/normalize-anydoc";
import { litertOcrToPages } from "./litert-ocr/normalize-litert-ocr";
import { paginateAnydoc } from "./anydoc/paginate-anydoc";
/** litert-ocr rechaza documentos con más páginas seleccionadas que esto (default 100). */
const MAX_PAGES = 1000;

type OnProgress = (progress: ExtractionProgress) => void;

/**
 * Extrae el texto de un documento en el hilo principal:
 * - PDF → litert-ocr: las páginas con capa de texto se leen con pdf.js (sin modelo
 *   OCR) y las escaneadas por OCR con layout. litert-ocr gestiona su propio worker.
 * - Formatos de office (docx, xlsx, …) → anydoc (WASM, síncrono).
 *
 * Los dos motores se importan de forma perezosa para que queden en chunks aparte
 * del bundle inicial. La salida de ambos se normaliza al mismo modelo de bloques.
 */
export class DocumentExtractor {
  async extract(
    file: File,
    range: PageRange,
    format: Format,
    onProgress?: OnProgress,
  ): Promise<ExtractionResult> {
    return format === "pdf"
      ? this.#extractPdf(file, range, onProgress)
      : this.#extractOffice(file, format);
  }

  async #extractPdf(
    file: File,
    range: PageRange,
    onProgress?: OnProgress,
  ): Promise<ExtractionResult> {
    try {
      const { convert } = await import("litert-ocr");
      const result = await convert(file, {
        to: "text",
        pages: toPagesOption(range),
        engine: "auto",
        layout: "geometry",
        maxPages: MAX_PAGES,
        // Descarga todos los modelos antes de terminar para que el OCR
        // completo quede disponible sin conexión en usos posteriores.
        eager: true,
        logger: (message) => {
          const progress = toExtractionProgress(message);
          if (progress) onProgress?.(progress);
        },
      });
      return { pages: litertOcrToPages(result.document), assets: [] };
    } catch (error) {
      throw toAppError(error);
    }
  }

  async #extractOffice(file: File, format: Format): Promise<ExtractionResult> {
    try {
      const anydoc = await import("@firecrawl/anydoc-wasm");
      await anydoc.default(); // init(): descarga y compila el .wasm
      const bytes = new Uint8Array(await file.arrayBuffer());
      // Síncrono: si falla, el Error trae `.code` ('unsupported' | 'malformed' | …)
      const document = anydoc.toDocument(bytes, format);

      // Las imágenes se referencian con un id estable en vez de una blob: URL:
      // los bytes se guardan en IndexedDB y se hidratan al cargar el documento.
      const assets: DocumentAsset[] = [];
      const blocks = anyDocToBlockNode(document, {
        resolveAssetUrl: (asset) => {
          assets.push({
            assetId: asset.id,
            mediaType: asset.mediaType,
            blob: new Blob([Uint8Array.from(asset.data)], {
              type: asset.mediaType,
            }),
          });
          return createAssetRef(asset.id);
        },
      });

      return {
        pages: paginateAnydoc(blocks) /* [
          {
            pageNumber: 1,
            blocks,
            text: blocksToPlainText(blocks),
            status: "ok",
          },
        ] */,
        assets,
      };
    } catch (error) {
      throw toAppError(error);
    }
  }
}

/** PageRange → la opción `pages` de litert-ocr ('5-' = desde la 5 hasta el final). */
function toPagesOption({ from, to }: PageRange): string {
  return to === undefined ? `${from}-` : `${from}-${to}`;
}

/** Traduce los mensajes del logger de litert-ocr a progreso de la app; null = ignorar. */
function toExtractionProgress(
  message: LoggerMessage,
): ExtractionProgress | null {
  switch (message.status) {
    case "loading runtime":
    case "loading model":
      return {
        stage: "loading-model",
        progress: message.progress,
        loaded: message.loaded,
        total: message.total,
        message: message.message,
      };
    case "recognizing text":
      return { stage: "recognizing", progress: message.progress };
    default:
      // 'initializing model', 'initialized', 'caching model', 'notice'
      return null;
  }
}

/** Normaliza los errores de los motores (OcrError con `.code`, Error de anydoc con `.code`) a AppError. */
function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const code =
    error instanceof Error && "code" in error
      ? String((error as { code: unknown }).code)
      : undefined;
  const message = error instanceof Error ? error.message : "Error desconocido";
  return new AppError(message, { cause: error, code });
}
