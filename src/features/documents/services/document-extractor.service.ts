import type { Format } from "@firecrawl/anydoc-wasm";
import type { LoggerMessage, PageResult } from "litert-ocr";
import { AppError } from "@/app/errors/app-error";
import type {
  ExtractionPage,
  ExtractionProgress,
  ExtractionResult,
  PageRange,
} from "../types";

/** litert-ocr rechaza documentos con más páginas seleccionadas que esto (default 100). */
const MAX_PAGES = 1000;

type OnProgress = (progress: ExtractionProgress) => void;

/**
 * Extrae el texto de un documento en el hilo principal:
 * - PDF → litert-ocr: las páginas con capa de texto se leen con pdf.js (sin modelo
 *   OCR) y las escaneadas por OCR con layout. litert-ocr gestiona su propio worker.
 * - Formatos de oficina (docx, xlsx, …) → anydoc (WASM, síncrono).
 *
 * Los dos motores se importan de forma perezosa para que queden en chunks aparte
 * del bundle inicial.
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
        to: "md",
        pages: toPagesOption(range),
        engine: "auto",
        maxPages: MAX_PAGES,
        logger: (message) => {
          const progress = toExtractionProgress(message);
          if (progress) onProgress?.(progress);
        },
      });

      return {
        pages: result.document.pages.map(toExtractionPage),
        allText: result.document.pages.map((page) => page.text).join("\n\n"),
      };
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
      const markdown = anydoc.toMarkdownBytes(bytes, format);

      return {
        pages: [
          {
            pageNumber: 1,
            markdown,
            text: markdown,
            engine: null,
            status: "ok",
          },
        ],
        allText: markdown,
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

function toExtractionPage(page: PageResult): ExtractionPage {
  return {
    pageNumber: page.page,
    markdown: page.markdown,
    text: page.text,
    engine: page.engine,
    status: page.status,
  };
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
