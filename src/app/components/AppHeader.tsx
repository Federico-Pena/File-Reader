import { ThemeToggle } from "@/app/components/ThemeToggle";
import { useThemeContext } from "@/app/context/useThemeContext";

interface AppHeaderProps {
  children: React.ReactNode | null;
}

export const AppHeader = ({ children }: AppHeaderProps) => {
  const { theme, toggleTheme } = useThemeContext();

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
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </div>
    </header>
  );
};
