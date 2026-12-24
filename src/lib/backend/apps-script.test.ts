import { describe, expect, it } from "vitest";
import { parseConnect } from "./apps-script";

const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_");

describe("parseConnect", () => {
  it("reads a connect link payload", () => {
    const url = "https://script.google.com/macros/s/abc/exec";
    expect(parseConnect(enc({ u: url, k: "k".repeat(64) }))).toEqual({ url, key: "k".repeat(64) });
  });
  it("rejects anything that isn't an Apps Script URL", () => {
    expect(parseConnect(enc({ u: "https://evil.example/x", k: "k".repeat(64) }))).toBeNull();
    expect(parseConnect("not-base64!!")).toBeNull();
  });
});
