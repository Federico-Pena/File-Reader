import { useEffect, useState } from "react";
import { Button } from "@/app/components/ui/Button";
import { ArrowLeftIcon, ArrowRightIcon } from "@/app/components/ui/Icons";
import { useDocumentStore } from "@/features/documents/stores/useDocumentStore";
import { SpeechControls } from "@/features/speech/components/SpeechControls";
import { RenderBlocks } from "@/features/textRender/components/RenderBlocks";

export function DocumentReader() {
  const [direction, setDirection] = useState<"next" | "previous">("next");
  const pages = useDocumentStore((state) => state.pages);
  const currentDocument = useDocumentStore((state) => state.currentDocument);
  const progress = useDocumentStore((state) => state.progress);
  const setPage = useDocumentStore((state) => state.setPage);
  const flushProgress = useDocumentStore((state) => state.flushProgress);

  useEffect(() => {
    const flush = () => {
      void flushProgress();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flush();
      }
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

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
  }, [page?.pageNumber]);

  if (!currentDocument || pages.length === 0) return null;

  const lastPage = pages[pages.length - 1].pageNumber;
  const currentPageNumber = page?.pageNumber ?? 0;

  const goToPage = (index: number) => {
    const targetPage = pages[index];
    if (!targetPage) return;
    setDirection(index > pageIndex ? "next" : "previous");
    setPage(targetPage.pageNumber);
  };
  if (!currentDocument) return null;
  return (
    <>
      <section className="mx-auto flex w-full flex-1 flex-col px-4 pt-8 pb-52 sm:px-6 sm:pt-12">
        <div className="flex flex-1 flex-col rounded-md border border-border bg-card/70 p-6 sm:p-10">
          <article
            key={page?.pageNumber ?? "empty"}
            style={
              {
                "--page-enter-offset": direction === "next" ? "24px" : "-24px",
              } as React.CSSProperties
            }
            className="page-enter flex-1 space-y-5 font-reader text-[1.05rem] leading-8"
          >
            {page && page.blocks?.length === 0 && (
              <p className="rounded-2xl border border-dashed border-border bg-secondary/40 px-4 py-6 text-center text-sm text-muted-foreground">
                No se pudo reconocer el texto de esta página.
              </p>
            )}

            {page && page.blocks?.length > 0 && (
              <RenderBlocks blocks={page.blocks} />
            )}
          </article>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20">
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
                {currentPageNumber} de {lastPage}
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
