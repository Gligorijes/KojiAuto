import { SYSTEM_ACTOR } from "@/lib/audit";
import { runExternalPriceImport } from "@/lib/external-price-api";

export const dynamic = "force-dynamic";

function isAuthorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization");
  if (header === `Bearer ${secret}`) return true;
  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json(
      { ok: false, error: "CRON_SECRET nije podešen u okruženju." },
      { status: 503 },
    );
  }
  if (!isAuthorized(request, secret)) {
    return Response.json({ ok: false, error: "Neovlašćen pristup." }, { status: 401 });
  }
  if (!process.env.PRICE_API_URL?.trim()) {
    return Response.json(
      { ok: false, error: "PRICE_API_URL nije podešen — spoljni izvor cena je isključen." },
      { status: 503 },
    );
  }

  const result = await runExternalPriceImport(SYSTEM_ACTOR);
  return Response.json(
    { ok: result.errors.length === 0, ...result },
    { status: result.errors.length === 0 ? 200 : 422 },
  );
}

export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}
