import { existsSync, readFileSync } from "node:fs";
import { appendFile, open } from "node:fs/promises";
import type { z } from "zod";

/**
 * Reads and validates a JSONL file. A truncated final line (no trailing newline, from a
 * crash mid-write) is skipped with a warning; any other bad line throws.
 */
export function readJsonl<T extends z.ZodType>(path: string, schema: T): z.infer<T>[] {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, "utf8");
  const lines = text.split("\n");
  const out: z.infer<T>[] = [];
  lines.forEach((line, i) => {
    if (line.trim() === "") return;
    const isTruncatedTail = i === lines.length - 1 && !text.endsWith("\n");
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch (err) {
      if (isTruncatedTail) {
        console.warn(`warning: ${path}:${i + 1} is a truncated final line; ignoring it`);
        return;
      }
      throw new Error(`${path}:${i + 1}: invalid JSON: ${(err as Error).message}`);
    }
    const res = schema.safeParse(parsed);
    if (!res.success) throw new Error(`${path}:${i + 1}: schema validation failed: ${res.error.message}`);
    out.push(res.data);
  });
  return out;
}

/**
 * Append-only JSONL writer. Validates each record before writing and serialises writes so
 * concurrent callers never interleave lines. Never rewrites existing bytes.
 */
export class JsonlAppender<T extends z.ZodType> {
  private queue: Promise<void> = Promise.resolve();
  private ready: Promise<void>;

  constructor(
    private readonly path: string,
    private readonly schema: T,
  ) {
    this.ready = this.terminateTruncatedTail();
  }

  /** If a previous crash left a partial line, start on a fresh line instead of gluing onto it. */
  private async terminateTruncatedTail(): Promise<void> {
    if (!existsSync(this.path)) return;
    const fh = await open(this.path, "r");
    try {
      const { size } = await fh.stat();
      if (size === 0) return;
      const buf = Buffer.alloc(1);
      await fh.read(buf, 0, 1, size - 1);
      if (buf.toString() !== "\n") await appendFile(this.path, "\n");
    } finally {
      await fh.close();
    }
  }

  append(record: z.input<T>): Promise<void> {
    const parsed = this.schema.parse(record);
    const line = JSON.stringify(parsed) + "\n";
    const next = this.queue.then(async () => {
      await this.ready;
      await appendFile(this.path, line, "utf8");
    });
    this.queue = next.catch(() => {});
    return next;
  }

  flush(): Promise<void> {
    return this.queue;
  }
}
