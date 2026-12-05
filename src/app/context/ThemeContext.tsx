import { createContext, useContext, useEffect, useState } from "react";
import { AppError } from "../errors/app-error";

export type Theme = "light" | "dark";

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";

  try {
    const stored = window.localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // localStorage puede no estar disponible en contextos restringidos.
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

const initialState = {
  theme: getInitialTheme(),
  toggleTheme: () => {},
};

const ThemeContext = createContext(initialState);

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

const useThemeContext = () => {
  const context = useContext(ThemeContext);
  if (!context)
    throw new AppError("useTheme must be used within a ThemeContext provider");
  return context;
};

export { ThemeContextProvider, useThemeContext };
