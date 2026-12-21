import { createBrowserClient } from "@supabase/ssr";
export function browser() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
export const configured =
  !!process.env.NEXT_PUBLIC_SUPABASE_URL &&
  !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export async function request(url: string, data?: unknown, options: {signal?:AbortSignal} = {}) {
  const res = await fetch(url, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
    signal:options.signal,
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error ?? "Unable to connect.");
  return result;
}
