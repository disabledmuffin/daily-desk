// Demo parser for "Waiting on Sam for the concert tickets by Friday".
import { parseTodo } from "./parse-todo";

export type ParsedWaiting = { who: string; what: string; expectedBy?: string };

export function parseWaiting(input: string, now = new Date()): ParsedWaiting | null {
  const text = input.trim().replace(/^(i'?m\s+)?(waiting|wait)\s+(on|for)\s+/i, "");
  const m = text.match(/^(.+?)\s+(?:for|to send|to)\s+(.+)$/i);
  if (!m) return null;
  const rest = parseTodo(m[2], now);
  if (!rest) return null;
  return { who: m[1].trim(), what: rest.title, expectedBy: rest.due };
}
