import type {
  DocumentAsset,
  DocumentMetaData,
  ExtractionPage,
  ReadingProgress,
} from "@/features/documents/types";

/**
 * Persistencia en IndexedDB:
 * - `documents`: una meta por documento (keyPath `id`).
 * - `pages`: una página por registro (keyPath `["documentId", "pageNumber"]`),
 *   para no reescribir el documento entero al actualizar una página.
 * - `assets`: bytes de imágenes embebidas (keyPath `["documentId", "assetId"]`).
 * - `progress`: última página + palabra leída (keyPath `documentId`).
 */
const DB_NAME = "file-reader";
const DB_VERSION = 1;

const STORE_DOCUMENTS = "documents";
const STORE_PAGES = "pages";
const STORE_ASSETS = "assets";
const STORE_PROGRESS = "progress";
const INDEX_BY_DOCUMENT = "byDocument";

type StoredPage = ExtractionPage & { documentId: string };
type StoredAsset = DocumentAsset & { documentId: string };
type StoredProgress = ReadingProgress & { documentId: string };

export interface LoadedDocumentData {
  meta: DocumentMetaData | null;
  pages: ExtractionPage[];
  assets: DocumentAsset[];
  progress: ReadingProgress | null;
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_DOCUMENTS)) {
        db.createObjectStore(STORE_DOCUMENTS, { keyPath: "id" });
      }

      if (!db.objectStoreNames.contains(STORE_PAGES)) {
        const store = db.createObjectStore(STORE_PAGES, {
          keyPath: ["documentId", "pageNumber"],
        });
        store.createIndex(INDEX_BY_DOCUMENT, "documentId");
      }

      if (!db.objectStoreNames.contains(STORE_ASSETS)) {
        const store = db.createObjectStore(STORE_ASSETS, {
          keyPath: ["documentId", "assetId"],
        });
        store.createIndex(INDEX_BY_DOCUMENT, "documentId");
      }

      if (!db.objectStoreNames.contains(STORE_PROGRESS)) {
        db.createObjectStore(STORE_PROGRESS, { keyPath: "documentId" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        databasePromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      reject(request.error ?? new Error("No se pudo abrir IndexedDB"));
    };
  });

  databasePromise = promise;
  promise.catch(() => {
    if (databasePromise === promise) databasePromise = null;
  });
  return promise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Falló una operación de IndexedDB"));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(
        transaction.error ?? new Error("Falló una transacción de IndexedDB"),
      );
    transaction.onabort = () =>
      reject(
        transaction.error ??
          new DOMException("Transacción de IndexedDB cancelada", "AbortError"),
      );
  });
}

function deleteByDocument(store: IDBObjectStore, documentId: string): void {
  const request = store
    .index(INDEX_BY_DOCUMENT)
    .openKeyCursor(IDBKeyRange.only(documentId));

  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) return;

    store.delete(cursor.primaryKey);
    cursor.continue();
  };
}

export async function loadDocumentMetas(): Promise<DocumentMetaData[]> {
  const db = await openDatabase();
  const transaction = db.transaction(STORE_DOCUMENTS, "readonly");
  const done = transactionDone(transaction);

  const request = transaction
    .objectStore(STORE_DOCUMENTS)
    .getAll() as IDBRequest<DocumentMetaData[]>;

  const metas = await requestToPromise(request);
  await done;

  return metas.sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadDocumentData(
  documentId: string,
): Promise<LoadedDocumentData> {
  const db = await openDatabase();
  const transaction = db.transaction(
    [STORE_DOCUMENTS, STORE_PAGES, STORE_ASSETS, STORE_PROGRESS],
    "readonly",
  );
  const done = transactionDone(transaction);

  const metaRequest = transaction
    .objectStore(STORE_DOCUMENTS)
    .get(documentId) as IDBRequest<DocumentMetaData | undefined>;
  const pagesRequest = transaction
    .objectStore(STORE_PAGES)
    .index(INDEX_BY_DOCUMENT)
    .getAll(IDBKeyRange.only(documentId)) as IDBRequest<StoredPage[]>;
  const assetsRequest = transaction
    .objectStore(STORE_ASSETS)
    .index(INDEX_BY_DOCUMENT)
    .getAll(IDBKeyRange.only(documentId)) as IDBRequest<StoredAsset[]>;
  const progressRequest = transaction
    .objectStore(STORE_PROGRESS)
    .get(documentId) as IDBRequest<StoredProgress | undefined>;

  const [meta, storedPages, storedAssets, storedProgress] = await Promise.all([
    requestToPromise(metaRequest),
    requestToPromise(pagesRequest),
    requestToPromise(assetsRequest),
    requestToPromise(progressRequest),
  ]);
  await done;

  return {
    meta: meta ?? null,
    pages: storedPages
      .sort((a, b) => a.pageNumber - b.pageNumber)
      .map((page) => ({
        pageNumber: page.pageNumber,
        blocks: page.blocks,
        text: page.text,
        status: page.status,
      })),
    assets: storedAssets.map((asset) => ({
      assetId: asset.assetId,
      mediaType: asset.mediaType,
      blob: asset.blob,
    })),
    progress: storedProgress
      ? {
          pageNumber: storedProgress.pageNumber,
          wordIndex: storedProgress.wordIndex,
        }
      : null,
  };
}

export async function saveDocument(
  meta: DocumentMetaData,
  pages: ExtractionPage[],
  assets: DocumentAsset[],
  progress?: ReadingProgress,
): Promise<void> {
  const db = await openDatabase();
  const storeNames = progress
    ? [STORE_DOCUMENTS, STORE_PAGES, STORE_ASSETS, STORE_PROGRESS]
    : [STORE_DOCUMENTS, STORE_PAGES, STORE_ASSETS];
  const transaction = db.transaction(storeNames, "readwrite");
  const done = transactionDone(transaction);

  transaction.objectStore(STORE_DOCUMENTS).put(meta);

  const pageStore = transaction.objectStore(STORE_PAGES);
  for (const page of pages) {
    pageStore.put({ ...page, documentId: meta.id } satisfies StoredPage);
  }

  const assetStore = transaction.objectStore(STORE_ASSETS);
  for (const asset of assets) {
    assetStore.put({ ...asset, documentId: meta.id } satisfies StoredAsset);
  }

  if (progress) {
    transaction.objectStore(STORE_PROGRESS).put({
      documentId: meta.id,
      pageNumber: progress.pageNumber,
      wordIndex: progress.wordIndex,
    } satisfies StoredProgress);
  }

  await done;
}

export async function saveProgress(
  documentId: string,
  progress: ReadingProgress,
): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(STORE_PROGRESS, "readwrite");
  const done = transactionDone(transaction);

  transaction.objectStore(STORE_PROGRESS).put({
    documentId,
    pageNumber: progress.pageNumber,
    wordIndex: progress.wordIndex,
  } satisfies StoredProgress);

  await done;
}

export async function deleteDocument(documentId: string): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(
    [STORE_DOCUMENTS, STORE_PAGES, STORE_ASSETS, STORE_PROGRESS],
    "readwrite",
  );
  const done = transactionDone(transaction);

  transaction.objectStore(STORE_DOCUMENTS).delete(documentId);
  transaction.objectStore(STORE_PROGRESS).delete(documentId);
  deleteByDocument(transaction.objectStore(STORE_PAGES), documentId);
  deleteByDocument(transaction.objectStore(STORE_ASSETS), documentId);

  await done;
}
