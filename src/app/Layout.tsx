import { useEffect } from "react";
import { useTheme } from "@/app/hooks/useTheme";
import { showEdgeTip } from "@/app/utils/edge-tip";
import { AppHeader } from "@/app/components/AppHeader";
import { Toaster } from "@/app/components/Toaster";
import { FileDropzone } from "@/features/documents/components/FileDropzone";
import type { PageRange } from "@/features/documents/types";
import { toast } from "sonner";

export const Layout = () => {
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    showEdgeTip();
  }, []);

  const handleFile = async (file: File, pageRange: PageRange) => {
    try {
      console.log(file, pageRange);
    } catch (error) {
      console.log(error);

      toast.error("No se pudo procesar el archivo", {
        description: file.name,
        position: "top-center",
      });
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader theme={theme} onToggleTheme={toggleTheme}>
        {null}
      </AppHeader>

      <main className="flex flex-1 flex-col">
        <FileDropzone onSubmit={handleFile} loading={false} />
      </main>

      <Toaster theme={theme} />
    </div>
  );
};
