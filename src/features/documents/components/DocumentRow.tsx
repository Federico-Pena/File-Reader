import { TrashIcon } from "@/app/components/ui/Icons";
import type { DocumentMetaData } from "@/features/documents/types";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

interface DocumentRowProps {
  doc: DocumentMetaData;
  active: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export function DocumentRow({
  doc,
  active,
  onSelect,
  onDelete,
}: DocumentRowProps) {
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  const handleConfirmKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      setConfirming(false);
    }
  };

  return (
    <li
      className={`group flex items-stretch rounded-xl transition-colors ${
        active ? "bg-accent/50" : "hover:bg-secondary/60"
      }`}
    >
      {confirming ? (
        <div
          className="flex w-full items-center justify-between gap-2 px-3 py-2.5"
          onKeyDown={handleConfirmKeyDown}
        >
          <p className="min-w-0 truncate text-[12.5px] text-muted-foreground">
            ¿Eliminar “{doc.name}”?
          </p>
          <div className="flex shrink-0 items-center gap-1">
            <button
              ref={cancelRef}
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-md px-2 py-1 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onDelete(doc.id)}
              className="rounded-md px-2 py-1 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              Eliminar
            </button>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => onSelect(doc.id)}
            aria-current={active ? "true" : undefined}
            className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left"
          >
            <span
              className={`size-1.5 shrink-0 rounded-full ${
                active ? "bg-primary" : "bg-transparent"
              }`}
            />
            <span className="min-w-0 flex-1">
              <span
                className={`block truncate font-heading text-[14.5px] leading-tight ${
                  active ? "text-foreground" : "text-foreground/80"
                }`}
              >
                {doc.name}
              </span>
            </span>
          </button>
          <div className="flex items-center pr-2">
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Eliminar ${doc.name}`}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground opacity-50 transition-all hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 md:opacity-30 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
            >
              <TrashIcon className="size-3.5" />
            </button>
          </div>
        </>
      )}
    </li>
  );
}
