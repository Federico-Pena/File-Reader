import type { CSSProperties } from "react";
import { Toaster as SonnerToaster } from "sonner";
import type { Theme } from "../hooks/useTheme";
import { AlertCircleIcon, CheckCircleIcon } from "./ui/Icons";

const toasterStyle = {
  "--normal-bg": "var(--popover)",
  "--normal-text": "var(--popover-foreground)",
  "--normal-border": "var(--border)",
  "--border-radius": "1rem",
  "--width": "380px",
  "--toast-close-button-start": "unset",
  "--toast-close-button-end": "0",
  "--toast-close-button-transform": "translate(35%, -35%)",
} as CSSProperties;

interface ToasterProps {
  theme: Theme;
}

export function Toaster({ theme }: ToasterProps) {
  return (
    <SonnerToaster
      theme={theme}
      position="bottom-center"
      offset={20}
      gap={10}
      closeButton
      className="font-sans!"
      style={toasterStyle}
      toastOptions={{
        duration: 4500,
        classNames: {
          toast:
            "shadow-[0_24px_60px_-24px_rgb(0_0_0/0.35)]! text-[13px]!",
          title: "text-[13px]! font-semibold! leading-snug!",
          description: "text-[12.5px]! leading-relaxed! text-muted-foreground!",
          closeButton:
            "border-border! bg-popover! text-muted-foreground! hover:bg-secondary! hover:text-foreground!",
        },
      }}
      icons={{
        success: <CheckCircleIcon className="size-4 text-primary" />,
        error: <AlertCircleIcon className="size-4 text-destructive" />,
      }}
    />
  );
}
