// Apps Script backend: your own Google Apps Script (apps-script/Code.gs) reads
// Gmail, Calendar and Google Tasks and keeps a private Sheet. The app talks to
// it with a private key that arrives in your one-time connect link.
// Protocol: POST text/plain JSON { action, key, ... } to the web app URL
// (text/plain avoids a CORS preflight, which Apps Script can't answer).
import type { Backend, ReceiptResult, RemoteSnapshot, WaitingFinding, WriteOp } from "./types";
import type { WaitingItem } from "../types";

export const EMPTY_SNAPSHOT: RemoteSnapshot = {
  syncedAt: new Date(0).toISOString(),
  calendars: [],
  meetings: [],
  awayDays: [],
  inbox: [],
  inboxStatus: {},
  todoGroups: [],
  todos: [],
  waiting: [],
  plan: [],
  review: { newMatters: 0, resolved: 0, awaitingReply: 0 },
};

export function appsScriptBackend(opts: { url: string; key: string }): Backend {
  async function call<T>(action: string, body: Record<string, unknown> = {}): Promise<T> {
    if (/\/dev\/?$/.test(opts.url)) throw new Error(DEV_LINK);
    let res: Response;
    try {
      res = await fetch(opts.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, key: opts.key, ...body }),
        redirect: "follow",
      });
    } catch {
      throw new Error("Couldn’t reach your Apps Script. Check your connection.");
    }
    if (!res.ok) throw new Error(`Apps Script ${action} failed (${res.status})`);
    const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
    if (!json.ok) throw new Error(json.error ?? `Apps Script ${action} failed`);
    return json.data as T;
  }
  return {
    kind: "apps-script",
    label: "Your Google account",
    initial: () => EMPTY_SNAPSHOT,
    sync: (_now, force) => call<RemoteSnapshot>("sync", force ? { force: true } : {}),
    apply: (op: WriteOp) => call<void>("apply", { op }),
    checkWaiting: (item: WaitingItem) => call<WaitingFinding>("checkWaiting", { id: item.id }),
    saveReceipt: (messageId: string) => call<ReceiptResult>("saveReceipt", { messageId }),
  };
}

export type ConnectResult = { ok: true; url: string; key: string } | { ok: false; error: string };

const NOT_A_LINK = "That doesn’t look like a Daily Desk connect link. Copy the whole link from the Setup tab of your Sheet and try again.";
const DEV_LINK =
  "This link uses your script’s test address (it ends in /dev), which only works inside the script editor. Set WEB_APP_URL to the /exec address (see step 3 of the setup guide), run setup again, and use the new link.";

/** Reads a connect link payload (base64url JSON {u, k}). */
export function parseConnect(payload: string): ConnectResult {
  try {
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const { u, k } = JSON.parse(atob(b64 + "===".slice((b64.length + 3) % 4))) as { u?: string; k?: string };
    if (typeof u !== "string" || typeof k !== "string" || !/^https:\/\/script\.google\.com\//.test(u) || k.length < 20) return { ok: false, error: NOT_A_LINK };
    if (/\/dev\/?$/.test(u)) return { ok: false, error: DEV_LINK };
    if (!/\/exec\/?$/.test(u)) return { ok: false, error: NOT_A_LINK };
    return { ok: true, url: u, key: k };
  } catch {
    return { ok: false, error: NOT_A_LINK };
  }
}
