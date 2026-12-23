import { fetchWindowEvents } from "@/lib/github";
import { handleInsights } from "@/lib/insights/handler";
import { aiConfig, ollama } from "@/lib/insights/provider";
import { loadGarden } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Explicit requests only. Separate from /api/garden, so images never wait for or depend on a model.
export async function POST(req: Request) {
  const ai = aiConfig();
  return handleInsights(req, {
    load: async (login) => (await loadGarden(login)).record,
    collect: fetchWindowEvents,
    ai,
    provider: ollama(ai),
  });
}
