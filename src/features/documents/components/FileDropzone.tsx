import type { ChangeEvent } from "react";
import { Button } from "@/app/components/ui/Button";
import { FormField } from "@/app/components/ui/FormField";
import {
  CheckCircleIcon,
  FileTextIcon,
  UploadIcon,
} from "@/app/components/ui/Icons";
import { Input } from "@/app/components/ui/Input";
import { useDocumentBackup } from "@/features/documents/hooks/useDocumentBackup";
import { useFileDropzone } from "@/features/documents/hooks/useFileDropzone";
import type { FileDropzoneProps } from "../types";

export function FileDropzone({ onSubmit, loading = false }: FileDropzoneProps) {
  const {
    inputRef: backupInputRef,
    isImporting,
    importFile,
    openImportPicker,
  } = useDocumentBackup();
  const {
    file,
    isPDF,
    errors,
    dragging,
    inputRef,
    from,
    to,
    acceptedTypes,
    supportedFormats,
    setFrom,
    setTo,
    handleChange,
    handleDrop,
    handleSubmit,
    setDragging,
    openFilePicker,
  } = useFileDropzone({ onSubmit, loading });

  const handleBackupChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void importFile(file);
  };

  return (
    <section className="flex flex-1 items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-xl space-y-6">
        {/* Dropzone */}
        <button
          type="button"
          onClick={openFilePicker}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setDragging(false);
          }}
          aria-invalid={!!errors?.inputFile}
          onDrop={handleDrop}
          disabled={loading}
          className={`relative flex w-full flex-col items-center overflow-hidden rounded-3xl border border-dashed p-6 text-center transition-all duration-200 sm:px-12 ${
            errors?.inputFile
              ? "border-destructive focus-visible:border-destructive"
              : dragging
                ? "border-primary bg-accent/70 shadow-[0_24px_60px_-40px_rgb(232_163_61/0.9)]"
                : "border-border bg-card/70 hover:border-primary/40 hover:bg-card"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            {file ? (
              <CheckCircleIcon className="size-7" />
            ) : (
              <FileTextIcon className="size-7" />
            )}
          </div>

          <h1 className="mt-6 w-full wrap-anywhere font-heading text-[26px] font-semibold tracking-tight text-foreground sm:text-[30px]">
            {file ? file.name : "Arrastrá tu archivo"}
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            {file
              ? "Archivo seleccionado"
              : "Hacé click o arrastrá un archivo aquí"}
          </p>

          <p className="mt-4 text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
            {supportedFormats}
          </p>
          {errors?.inputFile && (
            <p role="alert" className="mt-1.5 text-xs text-destructive">
              {errors.inputFile}
            </p>
          )}
        </button>

        <input
          ref={inputRef}
          type="file"
          accept={acceptedTypes}
          aria-label="Elegir archivo"
          tabIndex={-1}
          className="sr-only"
          onChange={handleChange}
        />

        {/* Page range */}
        {isPDF && file && (
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold text-foreground">Rango de páginas</h2>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <FormField label="Desde" htmlFor="page-from">
                <Input
                  id="page-from"
                  type="number"
                  min={1}
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  error={errors?.from}
                />
              </FormField>

              <FormField
                label="Hasta"
                htmlFor="page-to"
                description="Vacio = última página"
              >
                <Input
                  id="page-to"
                  type="number"
                  min={1}
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  error={errors?.to}
                />
              </FormField>
            </div>
          </div>
        )}

        {/* Submit */}
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!file || loading}
        >
          {loading ? "Procesando..." : "Enviar archivo"}
        </Button>

        <div className="flex flex-col items-center gap-1.5">
          <Button
            variant="outline"
            type="button"
            onClick={openImportPicker}
            disabled={loading || isImporting}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UploadIcon className="size-4" />
            {isImporting
              ? "Importando copia..."
              : "Importar copia de seguridad"}
          </Button>
        </div>

        <input
          ref={backupInputRef}
          type="file"
          accept=".zip,application/zip"
          aria-label="Elegir copia de seguridad"
          tabIndex={-1}
          className="sr-only"
          onChange={handleBackupChange}
        />
      </form>
    </section>
  );
}
