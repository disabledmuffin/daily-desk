// Apps Script backend (not switched on yet). When Tim sets it up, Settings
// stores the web-app URL and this backend takes over from the demo.
// Protocol: POST text/plain JSON { action, idToken, ... } to the web app URL
// (text/plain avoids a CORS preflight, which Apps Script can't answer).
// The script checks the Google ID token belongs to Tim before doing anything.
import type { Backend, RemoteSnapshot, WaitingFinding, WriteOp } from "./types";
import type { WaitingItem } from "../types";

export function appsScriptBackend(opts: { url: string; getIdToken: () => Promise<string>; cached: RemoteSnapshot }): Backend {
  async function call<T>(action: string, body: Record<string, unknown> = {}): Promise<T> {
    const res = await fetch(opts.url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, idToken: await opts.getIdToken(), ...body }),
    });
    if (!res.ok) throw new Error(`Apps Script ${action} failed: ${res.status}`);
    const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
    if (!json.ok) throw new Error(json.error ?? `Apps Script ${action} failed`);
    return json.data as T;
  }
  return {
    kind: "apps-script",
    label: "Your Google account",
    initial: () => opts.cached,
    sync: () => call<RemoteSnapshot>("sync"),
    apply: (op: WriteOp) => call<void>("apply", { op }),
    checkWaiting: (item: WaitingItem) => call<WaitingFinding>("checkWaiting", { id: item.id }),
  };
}
