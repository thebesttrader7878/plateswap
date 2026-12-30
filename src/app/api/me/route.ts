import { isAdmin, requireUser } from "@/lib/auth";
import { json } from "@/lib/http";
import { isDemoMode } from "@/lib/providers";
import { allowanceFor } from "@/lib/usage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const allowance = await allowanceFor(user.id);
  return json({
    email: user.email,
    admin: isAdmin(user),
    demoMode: isDemoMode(),
    ...allowance,
  });
}
