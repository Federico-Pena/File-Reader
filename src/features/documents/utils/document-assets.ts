import type { BlockNode, InlineNode } from "../block.types";
import type { DocumentAsset, ExtractionPage } from "../types";

/**
 * Los assets embebidos no se guardan como `blob:` (esa URL muere al recargar).
 * En la página persistida el `src` de la imagen es una referencia estable
 * (`asset://<id>`) y al cargar el documento se hidrata con un `blob:` nuevo
 * a partir de los bytes guardados en IndexedDB.
 */
const ASSET_REF_PREFIX = "asset://";

export function createAssetRef(assetId: number): string {
  return `${ASSET_REF_PREFIX}${assetId}`;
}

export function parseAssetRef(src: string): number | null {
  if (!src.startsWith(ASSET_REF_PREFIX)) return null;

  const raw = src.slice(ASSET_REF_PREFIX.length);
  if (!/^\d+$/.test(raw)) return null;

  const assetId = Number(raw);
  return Number.isSafeInteger(assetId) ? assetId : null;
}

export interface DocumentAssetUrls {
  urls: Map<number, string>;
  revoke: () => void;
}

/** Crea una object URL por asset; `revoke` libera todas al cerrar el documento. */
export function createAssetUrls(assets: DocumentAsset[]): DocumentAssetUrls {
  const urls = new Map<number, string>();
  for (const asset of assets) {
    urls.set(asset.assetId, URL.createObjectURL(asset.blob));
  }

  return {
    urls,
    revoke() {
      for (const url of urls.values()) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    },
  };
}

/** Reemplaza las referencias `asset://` de las páginas por las object URLs. */
export function hydratePagesAssets(
  pages: ExtractionPage[],
  assetUrls: Map<number, string>,
): ExtractionPage[] {
  for (const page of pages) {
    hydrateBlocks(page.blocks, assetUrls);
  }
  return pages;
}

function hydrateBlocks(blocks: BlockNode[], assetUrls: Map<number, string>) {
  for (const block of blocks) {
    switch (block.type) {
      case "heading":
      case "paragraph":
        hydrateInlines(block.content, assetUrls);
        break;
      case "list":
        hydrateBlocks(block.items, assetUrls);
        break;
      case "table":
        for (const row of block.rows) {
          for (const cell of row) {
            hydrateBlocks(cell.blocks, assetUrls);
          }
        }
        break;
      case "blockquote":
      case "footnote":
        hydrateBlocks(block.blocks, assetUrls);
        break;
      case "code":
      case "math":
      case "rule":
        break;
    }
  }
}

function hydrateInlines(inlines: InlineNode[], assetUrls: Map<number, string>) {
  for (const inline of inlines) {
    switch (inline.type) {
      case "image": {
        if (!inline.src) break;
        const assetId = parseAssetRef(inline.src);
        if (assetId === null) break;

        const url = assetUrls.get(assetId);
        if (url) {
          inline.src = url;
        } else {
          delete inline.src;
        }
        break;
      }
      case "strong":
      case "em":
      case "strike":
      case "code":
      case "link":
        if (inline.content) hydrateInlines(inline.content, assetUrls);
        break;
      default:
        break;
    }
  }
}
