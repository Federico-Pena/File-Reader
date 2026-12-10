import { useEffect } from "react";
import { showEdgeTip } from "@/app/utils/edge-tip";
import { AppHeader } from "@/app/components/AppHeader";
import { Toaster } from "@/app/components/Toaster";
import { FileDropzone } from "@/features/documents/components/FileDropzone";
import { useDocumentExtractor } from "@/features/documents/hooks/useDocumentExtractor";
import type { FileDropzoneProps } from "@/features/documents/types";
import { ThemeContextProvider } from "./context/ThemeContext";
import { logger } from "./utils/logger";

export const Layout = () => {
  useEffect(() => {
    showEdgeTip();
  }, []);

  const { extract, isProcessing } = useDocumentExtractor();

  const handleFile: FileDropzoneProps["onSubmit"] = async (
    file,
    pageRange,
    format,
  ) => {
    const result = await extract(file, pageRange, format);
    logger.log({ fileName: file.name, pageRange, format, result });
  };

  return (
    <ThemeContextProvider>
      <div className="flex min-h-dvh flex-col">
        <AppHeader>{null}</AppHeader>

        <main className="flex flex-1 flex-col">
          <FileDropzone onSubmit={handleFile} loading={isProcessing} />
        </main>

        <Toaster />
      </div>
    </ThemeContextProvider>
  );
};