import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type Theme = "light" | "dark";
interface ThemeState { theme: Theme; toggle: () => void; set: (t: Theme) => void; }

export const useTheme = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: "light",
      toggle: () => set({ theme: get().theme === "light" ? "dark" : "light" }),
      set: (theme) => set({ theme }),
    }),
    { name: "swm-theme" }
  )
);

export const ThemeBootstrap = () => {
  const { theme } = useTheme();
  useEffect(() => {
    const root = document.documentElement;
    // Add transition class for smooth theme switching
    root.classList.add("theme-transition");
    
    if (theme === "dark") {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    }
    
    // Update browser taskbar/address bar color
    const metaThemeColor = document.getElementById('theme-color');
    const msNav = document.querySelector('meta[name="msapplication-navbutton-color"]');
    const appleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    
    if (theme === "dark") {
      if (metaThemeColor) metaThemeColor.setAttribute('content', '#065f46');
      if (msNav) msNav.setAttribute('content', '#065f46');
      if (appleStatus) appleStatus.setAttribute('content', 'black-translucent');
    } else {
      if (metaThemeColor) metaThemeColor.setAttribute('content', '#10b981');
      if (msNav) msNav.setAttribute('content', '#10b981');
      if (appleStatus) appleStatus.setAttribute('content', 'default');
    }
    
    // Force repaint to ensure all elements update
    document.body.style.display = "none";
    document.body.offsetHeight; // Trigger reflow
    document.body.style.display = "";
  }, [theme]);
  return null;
};
