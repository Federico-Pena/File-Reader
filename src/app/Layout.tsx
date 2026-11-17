import { useEffect } from "react";
import { useTheme } from "@/app/hooks/useTheme";
import { showEdgeTip } from "@/app/utils/edge-tip";
import { AppHeader } from "@/app/components/AppHeader";
import { Toaster } from "@/app/components/Toaster";

export const Layout = () => {
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    showEdgeTip();
  }, []);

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
