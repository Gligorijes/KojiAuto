import { runSavedSearchCheck } from "@/lib/saved-searches";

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

  const result = await runSavedSearchCheck();
  return Response.json({ ok: true, ...result });
}

export async function GET(request: Request): Promise<Response> {
  return handle(request);
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}
