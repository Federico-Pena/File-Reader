import type { Format } from "@firecrawl/anydoc-wasm";

const FORMAT_BY_EXTENSION: Record<string, Format> = {
  pdf: "pdf",
  doc: "doc",
  docx: "docx",
  docm: "docx",
  dotx: "docx",
  dotm: "docx",
  odt: "odt",
  rtf: "rtf",
  epub: "epub",
  ppt: "ppt",
  pps: "ppt",
  pot: "ppt",
  pptx: "pptx",
  pptm: "pptx",
  ppsx: "pptx",
  ppsm: "pptx",
  potx: "pptx",
  xlsx: "xlsx",
  xlsm: "xlsx",
  xltx: "xlsx",
  xltm: "xlsx",
  ods: "ods",
  odp: "odp",
  csv: "csv",
};

const FORMAT_LABELS = [
  "PDF",
  "EPUB",
  "DOCX",
  "DOC",
  "ODT",
  "RTF",
  "PPTX",
  "PPT",
  "XLSX",
  "ODS",
  "ODP",
  "CSV",
];

export class DocumentValidation {
  static readonly ACCEPTED_FILE_TYPES = Object.keys(FORMAT_BY_EXTENSION)
    .map((extension) => `.${extension}`)
    .join(",");

  static readonly SUPPORTED_FORMATS_LABEL = FORMAT_LABELS.join(" · ");

  static detectFormat(fileName: string) {
    const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
    return FORMAT_BY_EXTENSION[extension];
  }

  static isSupportedFile(fileName: string) {
    return this.detectFormat(fileName) !== undefined;
  }
}
