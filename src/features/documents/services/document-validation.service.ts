interface DocumentFormatInfo {
  format: "PDF" | "EPUB" | "TXT" | "DOCX";
  extensions: readonly string[];
  mimeTypes: readonly string[];
}

export class DocumentValidation {
  private static readonly DOCUMENT_FORMATS: readonly DocumentFormatInfo[] = [
    {
      format: "PDF",
      extensions: ["pdf"],
      mimeTypes: ["application/pdf"],
    },
    {
      format: "EPUB",
      extensions: ["epub"],
      mimeTypes: ["application/epub+zip"],
    },
    {
      format: "TXT",
      extensions: ["txt"],
      mimeTypes: ["text/plain"],
    },
    {
      format: "DOCX",
      extensions: ["docx"],
      mimeTypes: [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
    },
  ];

  private static readonly FORMAT_BY_EXTENSION = new Map(
    DocumentValidation.DOCUMENT_FORMATS.flatMap(({ format, extensions }) =>
      extensions.map((extension) => [extension, format] as const),
    ),
  );

  private static readonly FORMAT_BY_MIME = new Map(
    DocumentValidation.DOCUMENT_FORMATS.flatMap(({ format, mimeTypes }) =>
      mimeTypes.map((mime) => [mime, format] as const),
    ),
  );

  static readonly ACCEPTED_FILE_TYPES =
    DocumentValidation.DOCUMENT_FORMATS.flatMap(({ extensions, mimeTypes }) => [
      ...extensions.map((extension) => `.${extension}`),
      ...mimeTypes,
    ]).join(", ");

  static readonly SUPPORTED_FORMATS_LABEL =
    DocumentValidation.DOCUMENT_FORMATS.map(({ format }) => format).join(" · ");

  private static extensionOf(file: File) {
    return file.name.split(".").pop()?.toLowerCase() ?? "";
  }

  static detectFormat(file: File) {
    const fromName = this.FORMAT_BY_EXTENSION.get(this.extensionOf(file));
    if (fromName) return fromName;
    const fromMime = this.FORMAT_BY_MIME.get(file.type.toLowerCase());
    if (fromMime) return fromMime;
    return "TXT";
  }

  static isSupportedFile(file: File) {
    return (
      this.FORMAT_BY_EXTENSION.has(this.extensionOf(file)) ||
      this.FORMAT_BY_MIME.has(file.type.toLowerCase())
    );
  }
}
