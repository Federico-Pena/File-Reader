import { useTheme } from "@/hooks/useTheme";
import { Toaster } from "@/components/Toaster";
import { AppHeader } from "@/components/AppHeader";

export const Layout = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader theme={theme} onToggleTheme={toggleTheme}>
        {null}
      </AppHeader>

      <main className="flex flex-1 flex-col"></main>

      <Toaster theme={theme} />
    </div>
  );
};
