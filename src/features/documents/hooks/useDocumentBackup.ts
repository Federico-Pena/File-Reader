import { useRef, useState } from "react";
import { toast } from "sonner";
import { logger } from "@/app/utils/logger";
import { downloadBlob } from "../services/document-backup.service";
import { useDocumentStore } from "../stores/useDocumentStore";

export function useDocumentBackup() {
  const exportStoreBackup = useDocumentStore((state) => state.exportBackup);
  const importStoreBackup = useDocumentStore((state) => state.importBackup);
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const handleExport = async () => {
    if (busyRef.current) return;

    busyRef.current = true;
    setIsExporting(true);
    const toastId = toast.loading("Preparando copia de seguridad...");

    try {
      const { blob, fileName, documentCount } = await exportStoreBackup();

      if (documentCount === 0) {
        toast.info("No hay documentos para exportar.", { id: toastId });
        return;
      }

      downloadBlob(blob, fileName);
      const label =
        documentCount === 1 ? "1 documento" : `${documentCount} documentos`;
      toast.success(`Copia exportada con ${label}.`, { id: toastId });
    } catch (error) {
      logger.error(error);
      toast.error("No se pudo exportar la copia de seguridad.", {
        id: toastId,
      });
    } finally {
      busyRef.current = false;
      setIsExporting(false);
    }
  };

  const importFile = async (file: File): Promise<boolean> => {
    if (busyRef.current) return false;

    busyRef.current = true;
    setIsImporting(true);
    const toastId = toast.loading("Importando copia de seguridad...");

    try {
      const { imported, skipped } = await importStoreBackup(file);

      if (imported === 0 && skipped === 0) {
        toast.info("La copia no contiene documentos.", { id: toastId });
      } else if (imported === 0) {
        const skippedLabel =
          skipped === 1 ? "1 ya existía" : `${skipped} ya existían`;
        toast.info(`No se importó ningún documento: ${skippedLabel}.`, {
          id: toastId,
        });
      } else {
        const importedLabel =
          imported === 1
            ? "1 documento importado"
            : `${imported} documentos importados`;
        const skippedLabel =
          skipped === 0
            ? ""
            : skipped === 1
              ? ", 1 omitido por ya existir"
              : `, ${skipped} omitidos por ya existir`;
        toast.success(`${importedLabel}${skippedLabel}.`, { id: toastId });
      }

      return true;
    } catch (error) {
      logger.error(error);
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo importar la copia de seguridad.",
        { id: toastId },
      );
      return false;
    } finally {
      busyRef.current = false;
      setIsImporting(false);
    }
  };

  const openImportPicker = () => {
    if (!busyRef.current) inputRef.current?.click();
  };

  return {
    inputRef,
    isExporting,
    isImporting,
    exportBackup: handleExport,
    importFile,
    openImportPicker,
  };
}
