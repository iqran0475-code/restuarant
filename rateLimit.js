import { callRpc } from './supabase.js';

const memoryStore = new Map();

export function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function checkMemoryRateLimit(key, maxRequests, windowSeconds) {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const entry = memoryStore.get(key);

  if (!entry || entry.windowStart + windowMs <= now) {
    memoryStore.set(key, { count: 1, windowStart: now });
    return { allowed: true, remaining: Math.max(maxRequests - 1, 0), retryAfter: 0 };
  }

  if (entry.count >= maxRequests) {
    const retryAfter = Math.max(Math.ceil((entry.windowStart + windowMs - now) / 1000), 1);
    return { allowed: false, remaining: 0, retryAfter };
  }

  entry.count += 1;
  return { allowed: true, remaining: Math.max(maxRequests - entry.count, 0), retryAfter: 0 };
}

/**
 * Enforces server-side rate limiting using Supabase PostgreSQL (persistent across
 * serverless invocations) with an in-memory fallback.
 */
export async function enforceRateLimit(req, res, { bucket, maxRequests, windowSeconds }) {
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}`;

  let result;
  try {
    const rpcResult = await callRpc('check_rate_limit', {
      p_key: key,
      p_max_requests: maxRequests,
      p_window_seconds: windowSeconds,
    });
    result = {
      allowed: Boolean(rpcResult?.allowed),
      remaining: Number(rpcResult?.remaining ?? 0),
      retryAfter: Number(rpcResult?.retry_after ?? 0),
    };
  } catch {
    result = checkMemoryRateLimit(key, maxRequests, windowSeconds);
  }

  res.setHeader('X-RateLimit-Limit', String(maxRequests));
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));

  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfter));
    res.status(429).json({
      success: false,
      code: 'RATE_LIMIT_EXCEEDED',
      message: `Too many requests. Please wait ${result.retryAfter} seconds before trying again.`,
      retryAfter: result.retryAfter,
    });
    return false;
  }

  return true;
}
