/**
 * Server-side Supabase RPC helper.
 * Uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from environment variables only.
 */

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      'Missing Supabase server configuration. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables.'
    );
  }

  return {
    url: url.replace(/\/+$/, ''),
    serviceRoleKey,
  };
}

export async function callRpc(functionName, params = {}) {
  const { url, serviceRoleKey } = getSupabaseConfig();

  const response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify(params),
  });

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = { message: text };
  }

  if (!response.ok) {
    const errMsg = payload?.message || payload?.error || `Supabase RPC ${functionName} failed (${response.status})`;
    const error = new Error(errMsg);
    error.status = response.status;
    error.details = payload;
    throw error;
  }

  return payload;
}
