import { useEffect, useRef } from "react";
import { Button } from "@/app/components/ui/Button";
import { ArrowLeftIcon, ArrowRightIcon } from "@/app/components/ui/Icons";
import { useDocumentStore } from "@/features/documents/stores/useDocumentStore";
import { SpeechControls } from "@/features/speech/components/SpeechControls";

function formatPageCount(count: number): string {
  return count === 1 ? "1 página" : `${count} páginas`;
}
export function DocumentReader() {
  const pages = useDocumentStore((state) => state.pages);
  const currentDocument = useDocumentStore((state) => state.currentDocument);
  const progress = useDocumentStore((state) => state.progress);
  const setPage = useDocumentStore((state) => state.setPage);
  const flushProgress = useDocumentStore((state) => state.flushProgress);
  const articleRef = useRef<HTMLElement | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const flush = () => {
      void flushProgress();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [flushProgress]);

  const pageIndex = Math.max(
    0,
    pages.findIndex((page) => page.pageNumber === progress.pageNumber),
  );
  const page = pages[pageIndex];
  const goToPage = (index: number) => {
    const target = pages[index];
    if (target) setPage(target.pageNumber);
  };

  if (!currentDocument) return null;
  return (
    <>
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-8 pb-52 sm:px-6 sm:pt-12">
        <div className="flex flex-1 flex-col rounded-3xl border border-border bg-card/70 p-6 sm:p-10">
          <article
            key={page?.pageNumber ?? "empty"}
            ref={articleRef}
            className="page-enter flex-1 space-y-5"
          >
            {page && page.blocks?.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
                No se pudo reconocer el texto de esta página.
              </p>
            )}

            {/* TODO: renderBlock(block, highlightForBlock(block)) */}
            <pre>{page && page.blocks?.map((block) => `${block.type}\n`)}</pre>
          </article>
        </div>
      </section>

      <div ref={dockRef} className="fixed inset-x-0 bottom-0 z-20">
        <div className="mx-auto w-full max-w-xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-2xl border border-border/70 bg-secondary p-3 shadow-lg sm:p-4">
            <SpeechControls />

            <nav
              aria-label="Paginación"
              className="flex items-center justify-between gap-2 pt-3"
            >
              <Button
                variant="outline"
                size="sm"
                onClick={() => goToPage(pageIndex - 1)}
                disabled={pageIndex <= 0}
              >
                <ArrowLeftIcon className="size-4" />
                Anterior
              </Button>

              <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground inline">
                {formatPageCount(pages.length)}
              </span>

              <Button
                variant="outline"
                size="sm"
                onClick={() => goToPage(pageIndex + 1)}
                disabled={pageIndex >= pages.length - 1}
              >
                Siguiente
                <ArrowRightIcon className="size-4" />
              </Button>
            </nav>
          </div>
        </div>
      </div>
    </>
  );
}
