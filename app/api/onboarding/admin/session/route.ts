import { cookies } from "next/headers";
import { clientIp, error, json } from "@/lib/onboarding/api.server";
import { mayTryPasscode, passcodeFailed, passcodeWorked } from "@/lib/onboarding/passcode-guard.server";
import { hubUrl } from "@/lib/onboarding/hub.server";
import { ADMIN_COOKIE, checkPasscode, issueAdminSession } from "@/lib/onboarding/security.server";

export async function POST(request: Request) {
  const address = clientIp(request);
  if (!mayTryPasscode(address)) {
    return error("Too many wrong passcodes. Wait 15 minutes, or open the HR console from the Workspace.", 429);
  }

  const body = (await request.json().catch(() => null)) as { passcode?: string } | null;
  const passcode = body?.passcode;

  if (typeof passcode !== "string" || !checkPasscode(passcode)) {
    passcodeFailed(address);
    return error("Incorrect passcode.", 401);
  }
  passcodeWorked(address);

  const store = await cookies();
  // No maxAge: the browser forgets the session when it closes. The value
  // itself stops working after two hours either way (issueAdminSession).
  store.set(ADMIN_COOKIE, issueAdminSession(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  return json({ ok: true, hub: hubUrl() !== null });
}

export async function DELETE() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE);
  return json({ ok: true });
}
