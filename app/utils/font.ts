const SYSTEM_FONTS = new Set([
  "Arial",
  "Courier New",
  "Times New Roman",
  "Trebuchet MS",
  "Palatino",
  "Garamond",
  "Lucida Grande",
  "Monaco/Lucida Console",
  "System UI",
]);

export function loadGoogleFont(fontFamily: string | null | undefined) {
  if (typeof document === "undefined") return; // SSR guard
  if (!fontFamily || fontFamily === "Default" || SYSTEM_FONTS.has(fontFamily)) return;

  const id = `google-font-${fontFamily.replace(/\s+/g, "-").toLowerCase()}`;
  if (document.getElementById(id)) return; // already loaded

  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${fontFamily.replace(
    /\s+/g,
    "+",
  )}:wght@400;700&display=swap`;
  document.head.appendChild(link);
}