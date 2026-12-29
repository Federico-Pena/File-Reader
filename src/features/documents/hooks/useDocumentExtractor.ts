import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import type { Format } from "@firecrawl/anydoc-wasm";
import { AppError } from "@/app/errors/app-error";
import { logger } from "@/app/utils/logger";
import { DocumentExtractor } from "../services/document-extractor.service";
import type { ExtractionProgress, ExtractionPage, PageRange } from "../types";
import { useDocumentStore } from "../stores/useDocumentStore";
import { createDocumentId } from "../utils/createDocumentId";

const TOAST_ID = "file-extract";

const STAGE_LABEL: Record<ExtractionProgress["stage"], string> = {
  "loading-model": "Descargando el modelo OCR…",
  recognizing: "Reconociendo el texto…",
};

/** Mensajes amigables para los códigos de error de los dos motores. */
const ERROR_MESSAGES: Record<string, string> = {
  // litert-ocr (OcrError.code)
  PDF_PASSWORD: "El PDF está protegido con contraseña.",
  DOC_TOO_MANY_PAGES: "Demasiadas páginas seleccionadas.",
  PDF_INVALID: "El PDF está dañado o no se pudo leer.",
  DOC_UNSUPPORTED_TYPE: "El documento no es un tipo compatible.",
  LANG_NOT_SUPPORTED:
    "El idioma del documento no está cubierto por el modelo OCR.",
  MODEL_FETCH_FAILED: "No se pudieron descargar los modelos OCR.",
  // anydoc (Error.code)
  unsupported: "Formato no soportado.",
  needsOcr: "El documento tiene páginas escaneadas que necesitan OCR.",
  malformed: "El documento está dañado o no tiene contenido legible.",
  encrypted: "El documento está protegido con contraseña.",
  resourceLimit: "El documento excede los límites de seguridad del conversor.",
  missingPart: "Falta una parte necesaria del documento.",
};

export function useDocumentExtractor() {
  const [isProcessing, setIsProcessing] = useState(false);
  const extractorRef = useRef<DocumentExtractor | null>(null);
  const addDocument = useDocumentStore((state) => state.addDocument);
  const extract = useCallback(
    async (
      file: File,
      pageRange: PageRange,
      format: Format,
    ): Promise<ExtractionPage[] | null> => {
      setIsProcessing(true);
      toast.loading("Preparando el documento…", { id: TOAST_ID });

      try {
        extractorRef.current ??= new DocumentExtractor();
        const result = await extractorRef.current.extract(
          file,
          pageRange,
          format,
          showProgress,
        );

        try {
          await addDocument(
            {
              format,
              name: file.name,
              id: createDocumentId(),
            },
            result,
          );
        } catch (error) {
          logger.error(error);
          toast.error("No se pudo guardar el documento", {
            id: TOAST_ID,
            description: describeError(error),
          });
          return null;
        }

        toast.success("Extracción finalizada", {
          id: TOAST_ID,
          description: describeResult(result.pages),
        });
        return result.pages;
      } catch (error) {
        logger.error(error);
        toast.error("No se pudo extraer el texto", {
          id: TOAST_ID,
          description: describeError(error),
        });
        return null;
      } finally {
        setIsProcessing(false);
      }
    },
    [addDocument],
  );

  return { isProcessing, extract };
}

function showProgress(progress: ExtractionProgress) {
  const description =
    progress.stage === "loading-model" && progress.total
      ? `${formatBytes(progress.loaded ?? 0)} de ${formatBytes(progress.total)}`
      : progress.stage === "recognizing"
        ? "Esto puede tardar un poco"
        : undefined;

  toast.loading(STAGE_LABEL[progress.stage], { id: TOAST_ID, description });
}

function describeResult(result: ExtractionPage[]): string {
  const failed = result.filter((page) => page.status === "failed").length;

  const parts = [
    `${result.length} ${result.length === 1 ? "página" : "páginas"}`,
  ];
  if (failed > 0) parts.push(`${failed} con error`);
  return parts.join(" · ");
}

function describeError(error: unknown): string {
  if (error instanceof AppError && error.code) {
    return ERROR_MESSAGES[error.code] ?? error.message;
  }
  return error instanceof Error ? error.message : "Error desconocido";
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"] as const;
  const exponent = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  return `${(bytes / 1024 ** exponent).toFixed(1)} ${units[exponent]}`;
}
