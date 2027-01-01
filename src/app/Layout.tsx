import { useEffect } from "react";
import { toast } from "sonner";
import { showEdgeTip } from "@/app/utils/edge-tip";
import { AppHeader } from "@/app/components/AppHeader";
import { Toaster } from "@/app/components/Toaster";
import { useInstallPrompt } from "@/app/pwa/useInstallPrompt";
import { usePersistentStorage } from "@/app/pwa/usePersistentStorage";
import { usePwaUpdate } from "@/app/pwa/usePwaUpdate";
import { FileDropzone } from "@/features/documents/components/FileDropzone";
import { useDocumentExtractor } from "@/features/documents/hooks/useDocumentExtractor";
import type { FileDropzoneProps } from "@/features/documents/types";

import { ThemeContextProvider } from "./context/ThemeContext";
import { logger } from "./utils/logger";
import { useDocumentStore } from "@/features/documents/stores/useDocumentStore";
import { DocumentSwitcher } from "@/features/documents/components/DocumentSwitcher";
import { DocumentReader } from "@/features/reader/components/DocumentReader";

export const Layout = () => {
  useEffect(() => {
    showEdgeTip();
  }, []);

  const { extract, isProcessing } = useDocumentExtractor();
  const currentDocument = useDocumentStore((state) => state.currentDocument);
  const documents = useDocumentStore((state) => state.documents);
  const initialize = useDocumentStore((state) => state.initialize);

  useInstallPrompt();
  usePwaUpdate(isProcessing);
  usePersistentStorage();
  useEffect(() => {
    initialize().catch((error) => {
      logger.error(error);
      toast.error("No se pudieron cargar los documentos guardados");
    });
  }, [initialize]);

  const handleFile: FileDropzoneProps["onSubmit"] = async (
    file,
    pageRange,
    format,
  ) => {
    await extract(file, pageRange, format);
  };

  return (
    <ThemeContextProvider>
      <div className="flex min-h-dvh flex-col">
        <AppHeader>
          {documents.length > 0 ? <DocumentSwitcher /> : null}
        </AppHeader>

        <main className="flex flex-1 flex-col">
          {currentDocument ? (
            <DocumentReader />
          ) : (
            <FileDropzone onSubmit={handleFile} loading={isProcessing} />
          )}
        </main>

        <Toaster />
      </div>
    </ThemeContextProvider>
  );
};
