import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await sql("select 1 as ok");
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
}
