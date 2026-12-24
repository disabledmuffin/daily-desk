// Hash routes for the single-file preview (artifact frames only pass a plain #name).
const TO_HASH: Record<string, string> = { "/": "today", "/settings": "prefs" };
export const toHash = (path: string) => {
  const p = path.split("?")[0];
  return TO_HASH[p] ?? p.replace(/^\//, "");
};
export const fromHash = (hash: string) => {
  const h = hash.replace(/^#/, "");
  if (!h || h === "today") return "/";
  if (h === "prefs") return "/settings";
  return "/" + h;
};
