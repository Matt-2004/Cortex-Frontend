/** Shares only the light or dark palette between the public site and the console. */
export const themeKey = "cortex.theme";
export type Theme = "Light" | "Dark";

export function readTheme(): Theme | null {
  const theme = localStorage.getItem(themeKey);
  return theme === "Light" || theme === "Dark" ? theme : null;
}
