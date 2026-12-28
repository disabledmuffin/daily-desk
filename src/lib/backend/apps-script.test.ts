import { describe, expect, it } from "vitest";
import { parseConnect } from "./apps-script";

const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_");

describe("parseConnect", () => {
  it("reads a connect link payload", () => {
    const url = "https://script.google.com/macros/s/abc/exec";
    expect(parseConnect(enc({ u: url, k: "k".repeat(64) }))).toEqual({ ok: true, url, key: "k".repeat(64) });
  });
  it("rejects anything that isn't an Apps Script URL", () => {
    expect(parseConnect(enc({ u: "https://evil.example/x", k: "k".repeat(64) })).ok).toBe(false);
    expect(parseConnect("not-base64!!").ok).toBe(false);
  });
  it("explains a /dev (editor test) link", () => {
    const r = parseConnect(enc({ u: "https://script.google.com/macros/s/abc/dev", k: "k".repeat(64) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/\/dev/);
  });
});
