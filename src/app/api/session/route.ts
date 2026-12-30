import { requireUser } from "@/lib/auth";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Like /api/me, but answers 200 with signedIn false for logged-out visitors, so public pages log no 401. */
export async function GET(request: Request) {
  const user = await requireUser(request);
  return json({ signedIn: !(user instanceof Response) });
}
