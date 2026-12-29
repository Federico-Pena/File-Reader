import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronDownIcon, PlusIcon } from "@/app/components/ui/Icons";
import { logger } from "@/app/utils/logger";
import { DocumentRow } from "./DocumentRow";
import { useDocumentStore } from "../stores/useDocumentStore";

export function DocumentSwitcher() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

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
        triggerRef.current?.focus();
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
      <button
        ref={triggerRef}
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
      </button>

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
            <button
              type="button"
              onClick={() => {
                onNew();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium text-foreground/80 transition-colors hover:bg-secondary/60 hover:text-foreground"
            >
              <PlusIcon className="size-4 text-primary" />
              Cargar otro archivo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
