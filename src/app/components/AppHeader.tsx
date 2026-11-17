import type { Theme } from "@/app/hooks/useTheme";
import { ThemeToggle } from "@/app/components/ThemeToggle";

interface AppHeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  children: React.ReactNode | null;
}

export const AppHeader = ({
  theme,
  onToggleTheme,
  children,
}: AppHeaderProps) => {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <div className="flex min-w-0 flex-1 justify-center px-1 sm:px-4">
          {children ? (
            children
          ) : (
            <span className="font-heading text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
              Lector de archivos
            </span>
          )}
        </div>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
    </header>
  );
};
