/**
 * Helper for calling Supabase Edge Functions.
 * Replaces all /api/* Express calls with direct Supabase function invocations.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export async function callEdgeFunction<T = any>(
  functionName: string,
  options: {
    method?: string;
    body?: Record<string, any>;
    token?: string | null;
  } = {}
): Promise<T> {
  const { method = "POST", body, token } = options;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "apikey": SUPABASE_ANON_KEY,
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${SUPABASE_URL}/functions/v1/${functionName}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Invalid response from ${functionName}`);
  }

  if (!response.ok) {
    throw new Error(data?.error || `Request failed with ${response.status}`);
  }

  return data as T;
}
