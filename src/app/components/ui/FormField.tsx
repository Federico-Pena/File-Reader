import type { ReactNode } from "react";

interface FormFieldProps {
  label: string;
  htmlFor: string;
  description?: string;
  children: ReactNode;
}

export function FormField({
  label,
  htmlFor,
  description,
  children,
}: FormFieldProps) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-medium text-foreground"
      >
        {label}
      </label>

      {children}

      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
