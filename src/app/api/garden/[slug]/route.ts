import { GitHubError } from "@/lib/github";
import { gardenGIF, gardenPNG, gardenSVG } from "@/lib/image";
import { allow, clientKey } from "@/lib/ratelimit";
import { loadGarden } from "@/lib/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/garden/:user        → JSON garden record
// GET /api/garden/:user.svg    → animated README image
// GET /api/garden/:user.png    → PNG (?scale=1-4)
// GET /api/garden/:user.gif    → looping animated GIF (?scale=1-4)
// Common query: ?theme=cherry&night=1&refresh=1
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const m = slug.match(/^(.+?)(?:\.(svg|png|gif|json))?$/)!;
  const [, username, ext = "json"] = m;
  const q = new URL(req.url).searchParams;
  if (!allow(clientKey(req.headers), 60) || (q.get("refresh") === "1" && !allow(`refresh:${clientKey(req.headers)}`, 5)))
    return Response.json({ error: "Too many requests. Please slow down." }, { status: 429, headers: { "Retry-After": "60" } });

  try {
    const { record, stale } = await loadGarden(username, { refresh: q.get("refresh") === "1" });
    const opts = { theme: q.get("theme"), night: q.get("night") === "1" };
    const cache = { "Cache-Control": "public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400" };
    if (ext === "png")
      return new Response(new Uint8Array(gardenPNG(record, { ...opts, scale: Number(q.get("scale") ?? 2) })), {
        headers: { "Content-Type": "image/png", ...cache },
      });
    if (ext === "gif")
      return new Response(new Uint8Array(gardenGIF(record, { ...opts, scale: Number(q.get("scale") ?? 2) })), {
        headers: { "Content-Type": "image/gif", ...cache },
      });
    if (ext === "svg") return new Response(gardenSVG(record, opts), { headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Content-Security-Policy": "default-src 'none'; img-src data:; style-src 'unsafe-inline'", ...cache } });
    return Response.json({ record, stale }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const status = e instanceof GitHubError ? e.status : 500;
    const message = e instanceof Error ? e.message : "Unexpected error";
    if (status === 500) console.error(e);
    return Response.json(
      { error: status === 500 ? "Something went wrong while growing this garden." : message, resetAt: e instanceof GitHubError ? e.resetAt : undefined },
      { status },
    );
  }
}
