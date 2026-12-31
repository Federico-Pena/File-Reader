import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { Unzipped, Zippable } from "fflate";
import type {
  DocumentAsset,
  DocumentMetaData,
  ExtractionPage,
  ReadingProgress,
} from "../types";

const BACKUP_FORMAT = "file-reader-backup";
const BACKUP_VERSION = 1;
const MANIFEST_PATH = "manifest.json";

export interface DocumentBackupEntry {
  meta: DocumentMetaData;
  pages: ExtractionPage[];
  assets: DocumentAsset[];
  progress: ReadingProgress | null;
}

interface BackupAssetReference {
  assetId: number;
  mediaType: string;
  path: string;
}

interface BackupDocumentManifest {
  meta: DocumentMetaData;
  progress: ReadingProgress | null;
  pages: ExtractionPage[];
  assets: BackupAssetReference[];
}

interface BackupManifest {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  documents: BackupDocumentManifest[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function invalidBackup(): Error {
  return new Error("El archivo no es una copia de seguridad válida.");
}

function parseMeta(value: unknown): DocumentMetaData {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    typeof value.name !== "string" ||
    typeof value.format !== "string"
  ) {
    throw invalidBackup();
  }

  return {
    id: value.id,
    name: value.name,
    format: value.format as DocumentMetaData["format"],
  };
}

function parsePages(value: unknown): ExtractionPage[] {
  if (!Array.isArray(value)) throw invalidBackup();

  return value.map((item) => {
    if (
      !isRecord(item) ||
      !isInteger(item.pageNumber) ||
      item.pageNumber < 1 ||
      !Array.isArray(item.blocks) ||
      typeof item.text !== "string" ||
      (item.status !== "ok" &&
        item.status !== "empty" &&
        item.status !== "failed")
    ) {
      throw invalidBackup();
    }

    return {
      pageNumber: item.pageNumber,
      blocks: item.blocks as ExtractionPage["blocks"],
      text: item.text,
      status: item.status,
    };
  });
}

function parseProgress(value: unknown): ReadingProgress | null {
  if (value === null || value === undefined) return null;

  if (
    !isRecord(value) ||
    !isInteger(value.pageNumber) ||
    value.pageNumber < 1 ||
    !isInteger(value.wordIndex) ||
    value.wordIndex < 0
  ) {
    throw invalidBackup();
  }

  return {
    pageNumber: value.pageNumber,
    wordIndex: value.wordIndex,
  };
}

function parseAssetReferences(value: unknown): BackupAssetReference[] {
  if (!Array.isArray(value)) throw invalidBackup();

  return value.map((item) => {
    if (
      !isRecord(item) ||
      !isInteger(item.assetId) ||
      item.assetId < 0 ||
      typeof item.mediaType !== "string" ||
      typeof item.path !== "string" ||
      !item.path.startsWith("assets/")
    ) {
      throw invalidBackup();
    }

    return {
      assetId: item.assetId,
      mediaType: item.mediaType,
      path: item.path,
    };
  });
}

export async function createBackupZip(
  entries: readonly DocumentBackupEntry[],
): Promise<Blob> {
  const files: Zippable = {};
  const documents: BackupDocumentManifest[] = [];

  for (const entry of entries) {
    const assets: BackupAssetReference[] = [];

    for (const asset of entry.assets) {
      const path = `assets/${entry.meta.id}/${asset.assetId}`;
      const bytes = new Uint8Array(await asset.blob.arrayBuffer());

      files[path] = [bytes, { level: 0 }];
      assets.push({
        assetId: asset.assetId,
        mediaType: asset.mediaType,
        path,
      });
    }

    documents.push({
      meta: entry.meta,
      progress: entry.progress,
      pages: entry.pages,
      assets,
    });
  }

  const manifest: BackupManifest = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    documents,
  };

  files[MANIFEST_PATH] = strToU8(JSON.stringify(manifest));

  const zipped = zipSync(files, { level: 6 });
  return new Blob([zipped], { type: "application/zip" });
}

export async function readBackupZip(file: Blob): Promise<DocumentBackupEntry[]> {
  let entries: Unzipped;

  try {
    const data = new Uint8Array(await file.arrayBuffer());
    entries = unzipSync(data);
  } catch {
    throw invalidBackup();
  }

  const manifestBytes = entries[MANIFEST_PATH];
  if (!manifestBytes) throw invalidBackup();

  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(manifestBytes));
  } catch {
    throw invalidBackup();
  }

  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) {
    throw invalidBackup();
  }

  if (raw.version !== BACKUP_VERSION) {
    throw new Error(
      "La copia fue creada con una versión que esta aplicación no puede importar.",
    );
  }

  if (!Array.isArray(raw.documents)) throw invalidBackup();

  return raw.documents.map((item) => {
    if (!isRecord(item)) throw invalidBackup();

    const meta = parseMeta(item.meta);
    const pages = parsePages(item.pages);
    const progress = parseProgress(item.progress);
    const assetReferences = parseAssetReferences(item.assets);

    const assets: DocumentAsset[] = assetReferences.map((reference) => {
      const bytes = entries[reference.path];
      if (!bytes) {
        throw new Error("La copia está incompleta: falta un recurso.");
      }

      return {
        assetId: reference.assetId,
        mediaType: reference.mediaType,
        blob: new Blob([new Uint8Array(bytes)], {
          type: reference.mediaType,
        }),
      };
    });

    return { meta, pages, progress, assets };
  });
}

export function createBackupFileName(now = new Date()): string {
  return `file-reader-backup-${now.toISOString().slice(0, 10)}.zip`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
