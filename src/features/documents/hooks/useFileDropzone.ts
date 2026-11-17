import { useRef, useState } from "react";
import type { ChangeEvent, DragEvent, SubmitEvent } from "react";
import { toast } from "sonner";
import type { PageRange } from "../types";
import { DocumentValidation } from "../services/document-validation.service";

interface UseFileDropzoneProps {
  onSubmit: (file: File, pageRange: PageRange) => void;
  loading?: boolean;
}

interface FileDropzoneErrors {
  from?: string;
  to?: string;
  inputFile?: string;
}

export function useFileDropzone({
  onSubmit,
  loading = false,
}: UseFileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<FileDropzoneErrors | null>(null);
  const [dragging, setDragging] = useState(false);
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("");

  const isPDF = file ? DocumentValidation.detectFormat(file) === "PDF" : false;
  const supportedFormats = DocumentValidation.SUPPORTED_FORMATS_LABEL;
  const acceptedTypes = DocumentValidation.ACCEPTED_FILE_TYPES;

  const acceptFiles = (files: FileList | null) => {
    if (loading) return;

    const selectedFile = files?.[0];
    if (!selectedFile) return;

    if (!DocumentValidation.isSupportedFile(selectedFile)) {
      setErrors((prev) => ({
        ...prev,
        inputFile: "Formato no soportado",
      }));
      return;
    }
    setErrors((prev) => ({
      ...prev,
      inputFile: undefined,
    }));
    setFile(selectedFile);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    acceptFiles(event.target.files);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    acceptFiles(event.dataTransfer.files);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!file || loading) return;

    const start = Number(from);
    const end = to.trim() === "" ? undefined : Number(to);

    if (isPDF) {
      if (!Number.isInteger(start) || start < 1) {
        setErrors((prev) => ({
          ...prev,
          from: "Ingresá una página inicial válida",
        }));
        return;
      }
      if (end !== undefined && (!Number.isInteger(end) || end < start)) {
        setErrors((prev) => ({
          ...prev,
          to: "El rango de páginas no es válido",
        }));
        return;
      }
    }

    setErrors((prev) => ({
      ...prev,
      to: undefined,
      from: undefined,
    }));
    onSubmit(file, { from: start, to: end });
  };

  return {
    file,
    isPDF,
    errors,
    dragging,
    inputRef,
    from,
    to,
    supportedFormats,
    acceptedTypes,
    setFrom,
    setTo,
    handleChange,
    handleDrop,
    handleSubmit,
    setDragging,
    openFilePicker: () => inputRef.current?.click(),
  };
}
