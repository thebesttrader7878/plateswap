import { isAdmin, requireUser } from "@/lib/auth";
import { json } from "@/lib/http";
import { isDemoMode } from "@/lib/providers";
import { deviceCookie, ipHashFor, newDeviceId, readDeviceId } from "@/lib/free-limit";
import { usageFor } from "@/lib/usage";
import { stripeConfigured } from "@/lib/plans";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await requireUser(request);
  if (user instanceof Response) return user;
  const deviceId = readDeviceId(request) ?? newDeviceId();
  const allowance = await usageFor(user.id, deviceId, await ipHashFor(request));
  const response = json({
    email: user.email,
    admin: isAdmin(user),
    demoMode: isDemoMode(),
    ...allowance,
    checkoutEnabled: stripeConfigured(),
  });
  response.headers.append("set-cookie", deviceCookie(deviceId));
  return response;
}
