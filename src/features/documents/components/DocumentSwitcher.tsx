import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { toast } from "sonner";
import {
  ChevronDownIcon,
  DownloadIcon,
  PlusIcon,
  UploadIcon,
} from "@/app/components/ui/Icons";
import { logger } from "@/app/utils/logger";
import { DocumentRow } from "./DocumentRow";
import { useDocumentBackup } from "../hooks/useDocumentBackup";
import { useDocumentStore } from "../stores/useDocumentStore";
import { Button } from "@/app/components/ui/Button";

export function DocumentSwitcher() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const {
    inputRef: backupInputRef,
    isExporting,
    isImporting,
    exportBackup,
    importFile,
    openImportPicker,
  } = useDocumentBackup();

  const currentDocument = useDocumentStore((state) => state.currentDocument);
  const removeDocument = useDocumentStore((state) => state.removeDocument);
  const selectDocument = useDocumentStore((state) => state.selectDocument);
  const closeCurrentDocument = useDocumentStore(
    (state) => state.closeCurrentDocument,
  );
  const documents = useDocumentStore((state) => state.documents);
  const onSelect = async (id: string) => {
    try {
      await selectDocument(id);
    } catch (error) {
      logger.error(error);
      toast.error("No se pudo abrir el documento");
    }
  };
  const onDelete = async (id: string) => {
    try {
      await removeDocument(id);
    } catch (error) {
      logger.error(error);
      toast.error("No se pudo eliminar el documento");
    }
  };
  const onNew = () => {
    closeCurrentDocument();
  };
  const handleBackupChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    void importFile(file).then((ok) => {
      if (ok) setOpen(false);
    });
  };
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative flex min-w-0 max-w-full justify-center"
    >
      <Button
        variant="outline"
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="document-switcher"
        className="flex min-w-0 max-w-full items-center gap-2 rounded-full border border-transparent px-3 py-2 text-left transition-colors hover:border-border hover:bg-secondary/60 aria-expanded:border-border aria-expanded:bg-secondary/60"
      >
        <span className="truncate font-heading text-[15px] font-medium leading-none text-foreground">
          {currentDocument?.name ?? "Elegir documento"}
        </span>
        <ChevronDownIcon
          className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </Button>

      {open && (
        <div
          id="document-switcher"
          className="absolute left-1/2 top-[calc(100%+10px)] z-50 w-[min(340px,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-border bg-popover p-1.5 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.35)]"
        >
          <div className="flex items-center justify-between px-3 pb-2 pt-1.5">
            <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
              Tus lecturas
            </span>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {documents.length}
            </span>
          </div>

          <ul className="max-h-76 overflow-y-auto overscroll-contain scrollbar-thin">
            {documents
              .toSorted((a, b) => a.name.localeCompare(b.name))
              .map((doc) => (
                <DocumentRow
                  key={doc.id}
                  doc={doc}
                  active={doc.id === currentDocument?.id}
                  onSelect={(id) => {
                    onSelect(id);
                    setOpen(false);
                  }}
                  onDelete={onDelete}
                />
              ))}
          </ul>

          <div className="mt-1 border-t border-border/60 pt-1">
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                onNew();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-foreground/80 transition-colors hover:bg-secondary/60 hover:text-foreground"
            >
              <PlusIcon className="size-4 text-primary" />
              Cargar otro archivo
            </Button>

            <div className="mt-1 grid grid-cols-2 gap-1 border-t border-border/60 px-1 pb-1 pt-1.5">
              <Button
                variant="outline"
                type="button"
                onClick={() => {
                  setOpen(false);
                  void exportBackup();
                }}
                disabled={isExporting || isImporting}
                className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                <DownloadIcon className="size-3.5 text-primary" />
                {isExporting ? "Exportando..." : "Exportar copia"}
              </Button>

              <Button
                variant="outline"
                type="button"
                onClick={openImportPicker}
                disabled={isImporting || isExporting}
                className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                <UploadIcon className="size-3.5 text-primary" />
                {isImporting ? "Importando..." : "Importar copia"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <input
        ref={backupInputRef}
        type="file"
        accept=".zip,application/zip"
        aria-label="Elegir copia de seguridad"
        tabIndex={-1}
        className="sr-only"
        onChange={handleBackupChange}
      />
    </div>
  );
}
