// Font family names are declared inside theme settings_data.json under
// arbitrary setting keys ending in "_font" — scan for that shape rather

import { FONT_FILE_EXTENSIONS } from "app/constants/fonts";

// than hardcoding key names, since every theme names them differently.
export const extractThemeFontNames = (settingsJson: string): string[] => {
  try {
    const parsed = JSON.parse(settingsJson);
    const found = new Set<string>();

    const scan = (obj: unknown) => {
      if (!obj || typeof obj !== "object") return;
      for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        if (
          typeof value === "string" &&
          /_font$/i.test(key) &&
          value.trim() !== ""
        ) {
          const familyName = value.split("_")[0];
          found.add(
            familyName
              .split("-")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" "),
          );
        } else if (typeof value === "object") {
          scan(value);
        }
      }
    };

    scan(parsed.current ?? parsed);
    return Array.from(found);
  } catch {
    return [];
  }
};

export const extractUploadedFontNames = (
  files: { alt: string | null; url: string }[],
): string[] => {
  return files
    .filter((f) => FONT_FILE_EXTENSIONS.some((ext) => f.url.toLowerCase().includes(ext)))
    .map((f) => {
      if (f.alt && f.alt.trim() !== "") return f.alt.trim();
      const filename = f.url.split("/").pop()?.split("?")[0] ?? "Unnamed Font";
      return filename.replace(/\.(woff2?|ttf|otf)$/i, "");
    });
};