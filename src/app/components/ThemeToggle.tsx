import type { Theme } from "../context/useThemeContext";
import { MoonIcon, SunIcon } from "./ui/Icons";

interface ThemeToggleProps {
  theme: Theme;
  onToggle: () => void;
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      className="cursor-pointer relative flex size-10 shrink-0 items-center justify-center rounded-full border border-border/70 bg-card/60 text-foreground/70 transition-colors hover:bg-secondary hover:text-foreground"
    >
      <SunIcon
        className={`absolute inset-0 m-auto size-4.5 transition-all duration-300 ${
          isDark
            ? "rotate-90 scale-0 opacity-0"
            : "rotate-0 scale-100 opacity-100"
        }`}
      />
      <MoonIcon
        className={`absolute inset-0 m-auto size-4.25 transition-all duration-300 ${
          isDark
            ? "rotate-0 scale-100 opacity-100"
            : "-rotate-90 scale-0 opacity-0"
        }`}
      />
    </button>
  );
}
