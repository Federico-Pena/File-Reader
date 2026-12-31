import { useEffect, useState } from "react";
import { getInitialTheme, ThemeContext } from "./useThemeContext";
import type { Theme } from "./useThemeContext";

const ThemeContextProvider = ({ children }: { children: React.ReactNode }) => {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    const root = window.document.documentElement;

    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;

    window.localStorage.setItem("theme", theme);

    const meta = window.document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute(
      "content",
      theme === "dark"
        ? "oklab(18.8319% 0.00197 0.00474)"
        : "oklab(95.929% 0.00135 0.01415)",
    );
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export { ThemeContextProvider };
