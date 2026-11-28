import type { Format } from "@firecrawl/anydoc-wasm";

export interface PageRange {
  from: number;
  to?: number;
}
export interface FileDropzoneProps {
  onSubmit: (file: File, pageRange: PageRange, type: Format) => void;
  loading?: boolean;
}
