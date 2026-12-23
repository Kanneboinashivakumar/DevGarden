// Server-only. The one supported provider is a local Ollama server, off unless DEVGARDEN_AI=local.
export type Provider = (system: string, data: unknown, schema: object, signal: AbortSignal) => Promise<unknown>;
export interface AiConfig { enabled: boolean; model: string; timeoutMs: number; url: string; problem?: string }

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);
const MAX_RESPONSE = 32 * 1024;

export function aiConfig(env: Record<string, string | undefined> = process.env): AiConfig {
  const off = (problem?: string): AiConfig => ({ enabled: false, model: "", timeoutMs: 0, url: "", problem });
  if ((env.DEVGARDEN_AI || "off") !== "local") return off();
  if (env.VERCEL) return off("A local model can't run on this host."); // several short-lived instances, and no model beside them
  const model = env.DEVGARDEN_MODEL?.trim() ?? "";
  if (!/^[\w./:-]{1,100}$/.test(model)) return off("DEVGARDEN_MODEL is not set to a model name.");
  let u: URL;
  try {
    u = new URL(env.DEVGARDEN_OLLAMA_URL || "http://127.0.0.1:11434");
  } catch {
    return off("DEVGARDEN_OLLAMA_URL is not a valid URL.");
  }
  if (u.protocol !== "http:" || !LOOPBACK.has(u.hostname) || u.username || u.pathname !== "/" || u.search)
    return off("DEVGARDEN_OLLAMA_URL must be a plain loopback address such as http://127.0.0.1:11434.");
  const t = Number(env.DEVGARDEN_AI_TIMEOUT_MS || 15_000);
  return { enabled: true, model, url: u.origin, timeoutMs: Number.isFinite(t) ? Math.min(120_000, Math.max(1_000, t)) : 15_000 };
}

export const ollama = (cfg: AiConfig): Provider => async (system, data, schema, signal) => {
  const res = await fetch(`${cfg.url}/api/chat`, {
    method: "POST", signal, redirect: "error", cache: "no-store", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: cfg.model, stream: false, format: schema, keep_alive: "10m",
      options: { temperature: 0, seed: 1, num_predict: 300, num_ctx: 4096 },
      messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(data) }],
    }),
  });
  if (!res.ok || !res.body) throw new Error(`model server returned ${res.status}`);
  const text = await readBounded(res.body, MAX_RESPONSE);
  if (text === null) throw new Error("model response too large");
  return JSON.parse((JSON.parse(text) as { message: { content: string } }).message.content);
};

/** Read a stream up to `max` bytes; null if it is larger. */
export async function readBounded(body: ReadableStream<Uint8Array>, max: number): Promise<string | null> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks).toString("utf8");
    n += value.byteLength;
    if (n > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}
