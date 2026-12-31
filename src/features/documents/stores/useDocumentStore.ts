import { create } from "zustand";
import { logger } from "@/app/utils/logger";
import type {
  DocumentMetaData,
  ExtractionPage,
  ExtractionResult,
  ReadingProgress,
} from "../types";
import {
  createAssetUrls,
  hydratePagesAssets,
} from "../utils/document-assets";
import {
  deleteDocument,
  loadDocumentData,
  loadDocumentMetas,
  saveDocument,
  saveProgress,
} from "./document.storage";
import {
  createBackupFileName,
  createBackupZip,
  readBackupZip,
} from "../services/document-backup.service";
import type { DocumentBackupEntry } from "../services/document-backup.service";

const DEFAULT_PROGRESS: ReadingProgress = { pageNumber: 1, wordIndex: 0 };
/** Mientras se lee, el wordIndex se guarda como mucho con esta frecuencia. */
const PROGRESS_SAVE_INTERVAL_MS = 1500;

type DocumentStore = {
  initialize: () => Promise<void>;
  initialized: boolean;
  documents: DocumentMetaData[];
  currentDocument: DocumentMetaData | null;
  pages: ExtractionPage[];
  progress: ReadingProgress;
  addDocument: (
    meta: DocumentMetaData,
    result: ExtractionResult,
  ) => Promise<void>;
  removeDocument: (id: string) => Promise<void>;
  closeCurrentDocument: () => Promise<void>;
  selectDocument: (id: string) => Promise<void>;
  exportBackup: () => Promise<{
    blob: Blob;
    fileName: string;
    documentCount: number;
  }>;
  importBackup: (
    file: File,
  ) => Promise<{ imported: number; skipped: number }>;
  setPage: (pageNumber: number) => void;
  setWordIndex: (wordIndex: number) => void;
  flushProgress: () => Promise<void>;
};

export const useDocumentStore = create<DocumentStore>((set, get) => {
  let revokeAssetUrls: (() => void) | null = null;
  let progressTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingProgress: {
    documentId: string;
    progress: ReadingProgress;
  } | null = null;
  let progressWrite: Promise<void> = Promise.resolve();
  let selectToken = 0;

  const clearProgressTimer = () => {
    if (progressTimer === null) return;
    clearTimeout(progressTimer);
    progressTimer = null;
  };

  /** Serializa las escrituras de progreso; los errores se loguean sin cortar la lectura. */
  const enqueueProgressWrite = (
    documentId: string,
    progress: ReadingProgress,
  ): Promise<void> => {
    progressWrite = progressWrite
      .catch(() => {})
      .then(() => saveProgress(documentId, progress))
      .catch((error: unknown) => {
        logger.error(error);
      });
    return progressWrite;
  };

  const flushPendingProgress = async (): Promise<void> => {
    clearProgressTimer();
    const entry = pendingProgress;
    pendingProgress = null;
    if (entry) {
      enqueueProgressWrite(entry.documentId, entry.progress);
    }
    await progressWrite;
  };

  const releaseCurrentAssets = () => {
    revokeAssetUrls?.();
    revokeAssetUrls = null;
  };

  return {
    initialized: false,
    documents: [],
    currentDocument: null,
    pages: [],
    progress: DEFAULT_PROGRESS,

    initialize: async () => {
      if (get().initialized) return;
      const documents = await loadDocumentMetas();
      set({ documents, initialized: true });
    },

    addDocument: async (meta, result) => {
      selectToken += 1;
      await flushPendingProgress();
      // Guardar antes de hidratar: en IndexedDB van las referencias `asset://`,
      // no las blob: URLs de la sesión actual.
      await saveDocument(meta, result.pages, result.assets);

      const assetUrls = createAssetUrls(result.assets);
      const pages = hydratePagesAssets(result.pages, assetUrls.urls);
      const firstPageNumber = pages[0]?.pageNumber ?? 1;

      releaseCurrentAssets();
      revokeAssetUrls = assetUrls.revoke;
      clearProgressTimer();
      pendingProgress = null;

      set((state) => ({
        documents: [
          ...state.documents.filter((doc) => doc.id !== meta.id),
          meta,
        ],
        currentDocument: meta,
        pages,
        progress: { pageNumber: firstPageNumber, wordIndex: 0 },
      }));
    },

    selectDocument: async (id) => {
      if (get().currentDocument?.id === id) return;

      const token = ++selectToken;
      await flushPendingProgress();

      const data = await loadDocumentData(id);
      if (token !== selectToken) return;

      if (!data.meta) {
        set((state) => ({
          documents: state.documents.filter((doc) => doc.id !== id),
        }));
        throw new Error("El documento ya no existe");
      }

      const assetUrls = createAssetUrls(data.assets);
      const pages = hydratePagesAssets(data.pages, assetUrls.urls);
      const firstPageNumber = pages[0]?.pageNumber ?? 1;
      const stored = data.progress;
      const progress =
        stored && pages.some((page) => page.pageNumber === stored.pageNumber)
          ? stored
          : { pageNumber: firstPageNumber, wordIndex: 0 };

      releaseCurrentAssets();
      revokeAssetUrls = assetUrls.revoke;
      clearProgressTimer();
      pendingProgress = null;

      set({ currentDocument: data.meta, pages, progress });
    },

    removeDocument: async (id) => {
      const isCurrent = get().currentDocument?.id === id;
      if (isCurrent) {
        selectToken += 1;
        clearProgressTimer();
        pendingProgress = null;
        await progressWrite;
      }

      await deleteDocument(id);

      if (get().currentDocument?.id === id) {
        releaseCurrentAssets();
        set((state) => ({
          documents: state.documents.filter((doc) => doc.id !== id),
          currentDocument: null,
          pages: [],
          progress: DEFAULT_PROGRESS,
        }));
      } else {
        set((state) => ({
          documents: state.documents.filter((doc) => doc.id !== id),
        }));
      }
    },

    closeCurrentDocument: async () => {
      selectToken += 1;
      await flushPendingProgress();
      releaseCurrentAssets();
      set({
        currentDocument: null,
        pages: [],
        progress: DEFAULT_PROGRESS,
      });
    },

    exportBackup: async () => {
      await flushPendingProgress();

      const metas = await loadDocumentMetas();
      const entries: DocumentBackupEntry[] = [];

      for (const meta of metas) {
        const data = await loadDocumentData(meta.id);
        if (!data.meta) continue;

        entries.push({
          meta: data.meta,
          pages: data.pages,
          assets: data.assets,
          progress: data.progress ?? {
            pageNumber: data.pages[0]?.pageNumber ?? 1,
            wordIndex: 0,
          },
        });
      }

      return {
        blob: await createBackupZip(entries),
        fileName: createBackupFileName(),
        documentCount: entries.length,
      };
    },

    importBackup: async (file) => {
      const entries = await readBackupZip(file);
      await flushPendingProgress();

      const existingIds = new Set(
        (await loadDocumentMetas()).map((document) => document.id),
      );

      let imported = 0;
      let skipped = 0;
      let firstImportedId: string | null = null;

      for (const entry of entries) {
        if (existingIds.has(entry.meta.id)) {
          skipped += 1;
          continue;
        }

        await saveDocument(
          entry.meta,
          entry.pages,
          entry.assets,
          entry.progress ?? undefined,
        );

        existingIds.add(entry.meta.id);
        imported += 1;
        firstImportedId ??= entry.meta.id;
      }

      const documents = await loadDocumentMetas();
      set({ documents });

      if (imported > 0 && !get().currentDocument && firstImportedId) {
        try {
          await get().selectDocument(firstImportedId);
        } catch (error) {
          logger.error(error);
        }
      }

      return { imported, skipped };
    },

    setPage: (pageNumber) => {
      const { currentDocument, pages } = get();
      if (!currentDocument) return;
      if (!pages.some((page) => page.pageNumber === pageNumber)) return;

      const progress: ReadingProgress = { pageNumber, wordIndex: 0 };
      set({ progress });
      clearProgressTimer();
      pendingProgress = null;
      void enqueueProgressWrite(currentDocument.id, progress);
    },

    setWordIndex: (wordIndex) => {
      const { currentDocument, progress } = get();
      if (!currentDocument || progress.wordIndex === wordIndex) return;

      const next: ReadingProgress = { ...progress, wordIndex };
      set({ progress: next });
      pendingProgress = { documentId: currentDocument.id, progress: next };

      if (progressTimer === null) {
        progressTimer = setTimeout(() => {
          progressTimer = null;
          const entry = pendingProgress;
          pendingProgress = null;
          if (entry) {
            void enqueueProgressWrite(entry.documentId, entry.progress);
          }
        }, PROGRESS_SAVE_INTERVAL_MS);
      }
    },

    flushProgress: async () => {
      await flushPendingProgress();
    },
  };
});
