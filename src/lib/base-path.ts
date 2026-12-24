/** Prefix for files in /public when the site lives in a sub-folder (GitHub Pages). */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const asset = (p: string) => `${BASE}${p}`;
