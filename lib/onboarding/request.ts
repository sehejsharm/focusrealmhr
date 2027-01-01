/** What a page shows when the server could not be reached, or answered with something other than JSON. */
const TROUBLE = "Something went wrong on our side. Wait a minute and try again.";

/**
 * fetch for the candidate pages. Never throws: a dropped connection or an error
 * page comes back as { ok: false } with a message to show, so no button is left
 * spinning and nothing looks saved when it was not.
 */
export async function request<T>(
  url: string,
  init?: RequestInit,
): Promise<{ ok: true; status: number; data: T } | { ok: false; status: number; error: string }> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    return { ok: false, status: 0, error: "Could not reach the server. Check your connection and try again." };
  }
  const data = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (response.ok && data) return { ok: true, status: response.status, data };
  return { ok: false, status: response.ok ? 500 : response.status, error: data?.error ?? TROUBLE };
}
