// To-do subgroups: a Google Tasks list named "Home / Garage" is the Garage
// subgroup of Home. Lists without a slash are top-level groups.
export function splitGroup(name: string): { top: string; sub: string | null } {
  const i = name.indexOf("/");
  if (i < 0) return { top: name.trim(), sub: null };
  return { top: name.slice(0, i).trim(), sub: name.slice(i + 1).trim() || null };
}

/** Top-level groups in list order, each with its subgroups in order. */
export function groupTree(names: readonly string[]): { top: string; subs: string[] }[] {
  const out: { top: string; subs: string[] }[] = [];
  for (const n of names) {
    const { top, sub } = splitGroup(n);
    let g = out.find((x) => x.top === top);
    if (!g) out.push((g = { top, subs: [] }));
    if (sub && !g.subs.includes(sub)) g.subs.push(sub);
  }
  return out;
}
