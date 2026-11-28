import { useEffect } from "react";
import { showEdgeTip } from "@/app/utils/edge-tip";
import { AppHeader } from "@/app/components/AppHeader";
import { Toaster } from "@/app/components/Toaster";
import { FileDropzone } from "@/features/documents/components/FileDropzone";
import type { FileDropzoneProps, PageRange } from "@/features/documents/types";
import { toast } from "sonner";
import { ThemeContextProvider } from "./context/ThemeContext";

export const Layout = () => {
  useEffect(() => {
    showEdgeTip();
  }, []);

  const handleFile: FileDropzoneProps["onSubmit"] = async (
    file,
    pageRange,
    format,
  ) => {
    try {
      console.log(file, pageRange, format);
    } catch (error) {
      console.log(error);

      toast.error("No se pudo procesar el archivo", {
        description: file.name,
        position: "top-center",
      });
    }
  };

  return (
    <ThemeContextProvider>
      <div className="flex min-h-dvh flex-col">
        <AppHeader>{null}</AppHeader>

        <main className="flex flex-1 flex-col">
          <FileDropzone onSubmit={handleFile} loading={false} />
        </main>

        <Toaster />
      </div>
    </ThemeContextProvider>
  );
};
