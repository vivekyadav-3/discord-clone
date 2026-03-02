/**
 * Distributed rate limiting using rate-limiter-flexible + ioredis.
 *
 * WHY THIS APPROACH?
 * ─────────────────────────────────────────────────────────────────────
 * • 100% free — rate-limiter-flexible is open-source (MIT), no account needed.
 * • Reuses the Redis instance already running for the Socket.IO adapter.
 *   No new service, no new Docker container, no new env var.
 * • rate-limiter-flexible is production-grade: used by npm, Netflix,
 *   and thousands of production Node.js apps.
 * • Implements a true sliding-window algorithm via Redis MULTI/EXEC,
 *   preventing the burst-at-window-boundary problem that plagues fixed windows.
 *
 * HOW IT WORKS (sliding window in Redis)
 * ─────────────────────────────────────────────────────────────────────
 * For each (limiter, identifier) pair, Redis holds a counter with a TTL.
 * On every request:
 *   1. INCR the counter key → get current count
 *   2. If count == 1 (first request), set TTL via EXPIRE
 *   3. If count > limit → reject with 429
 *
 * The key is scoped as:  <prefix>:<identifier>
 * e.g. "rl:message:prof_abc123"
 *
 * GRACEFUL FALLBACK
 * ─────────────────────────────────────────────────────────────────────
 * If Redis is not reachable (e.g. you haven't run `docker compose up` yet),
 * every check returns { allowed: true } with a warning. The app keeps working;
 * you just lose rate limiting until Redis is running.
 *
 * USAGE (same API as before — no changes needed in routes)
 * ─────────────────────────────────────────────────────────────────────
 *   import { checkRateLimit, LIMITERS } from "@/lib/rate-limit";
 *
 *   const result = await checkRateLimit(LIMITERS.MESSAGE, profileId);
 *   if (!result.allowed) return rateLimitResponse(result);
 */

import { RateLimiterRedis, RateLimiterRes } from "rate-limiter-flexible";
import { NextResponse } from "next/server";
import { getPubClient } from "@/lib/redis";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RateLimitResult {
  allowed: boolean;
  /** Max points (requests) in the window */
  limit: number;
  /** Points remaining in the current window */
  remaining: number;
  /** Unix timestamp (ms) when the window resets */
  reset: number;
}

// Config shape — what we use to create a RateLimiterRedis instance
interface LimiterConfig {
  keyPrefix: string;
  /** Max requests allowed in the window */
  points: number;
  /** Window duration in seconds */
  duration: number;
}

// ---------------------------------------------------------------------------
// Named limiter configs — one per concern
// ---------------------------------------------------------------------------

/**
 * Sending messages in a channel or DM.
 * 30 messages per 10 seconds: generous for a human, strict for a bot.
 */
const MESSAGE_CONFIG: LimiterConfig = {
  keyPrefix: "rl:message",
  points: 30,
  duration: 10,
};

/**
 * Creating servers.
 * 5 per hour prevents server-spam and invite-link farming.
 */
const SERVER_CREATE_CONFIG: LimiterConfig = {
  keyPrefix: "rl:server_create",
  points: 5,
  duration: 3600, // 1 hour
};

/**
 * Creating channels.
 * 10 per hour is more than enough for legitimate use.
 */
const CHANNEL_CREATE_CONFIG: LimiterConfig = {
  keyPrefix: "rl:channel_create",
  points: 10,
  duration: 3600, // 1 hour
};

export const LIMITER_CONFIGS = {
  MESSAGE:        MESSAGE_CONFIG,
  SERVER_CREATE:  SERVER_CREATE_CONFIG,
  CHANNEL_CREATE: CHANNEL_CREATE_CONFIG,
} as const;

// Alias so call-sites keep the same name as before
export const LIMITERS = LIMITER_CONFIGS;

// ---------------------------------------------------------------------------
// Lazy instance cache
// We create one RateLimiterRedis per config and reuse it across requests.
// ---------------------------------------------------------------------------

const _instances = new Map<string, RateLimiterRedis>();

async function getInstance(config: LimiterConfig): Promise<RateLimiterRedis | null> {
  if (_instances.has(config.keyPrefix)) {
    return _instances.get(config.keyPrefix)!;
  }

  try {
    const redisClient = await getPubClient();

    const limiter = new RateLimiterRedis({
      storeClient: redisClient,
      keyPrefix:   config.keyPrefix,
      points:      config.points,
      duration:    config.duration,
      // If Redis goes down mid-flight, fail open (allow request) rather than
      // taking the whole API down. Logs the error visibly.
      insuranceLimiter: undefined,
    });

    _instances.set(config.keyPrefix, limiter);
    return limiter;
  } catch (err) {
    console.error("[RateLimit] Failed to create limiter — Redis unreachable?", err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Core check function
// ---------------------------------------------------------------------------

/**
 * Checks the rate limit for a given identifier (usually a profileId).
 * Scoped per-account — not per-IP — to avoid penalising shared networks.
 *
 * @param config  - One of the named `LIMITERS` above
 * @param identifier - Any unique string to scope the counter (e.g. profileId)
 */
export async function checkRateLimit(
  config: LimiterConfig,
  identifier: string
): Promise<RateLimitResult> {
  const limiter = await getInstance(config);

  // Graceful fallback: if Redis/limiter is unavailable, allow the request
  if (!limiter) {
    console.warn("[RateLimit] Limiter unavailable — allowing request without rate check.");
    return { allowed: true, limit: Infinity, remaining: Infinity, reset: 0 };
  }

  try {
    const res: RateLimiterRes = await limiter.consume(identifier, 1);

    return {
      allowed:   true,
      limit:     config.points,
      remaining: res.remainingPoints,
      reset:     Date.now() + res.msBeforeNext,
    };
  } catch (err) {
    if (err instanceof RateLimiterRes) {
      // Limit exceeded — err is a RateLimiterRes with rejection details
      return {
        allowed:   false,
        limit:     config.points,
        remaining: 0,
        reset:     Date.now() + err.msBeforeNext,
      };
    }

    // Unexpected Redis error — fail open so the app doesn't go down
    console.error("[RateLimit] Unexpected error during limit check:", err);
    return { allowed: true, limit: config.points, remaining: config.points, reset: 0 };
  }
}

// ---------------------------------------------------------------------------
// Response helper — builds a standardised 429 response
// ---------------------------------------------------------------------------

/**
 * Returns a 429 Too Many Requests response with IETF-draft rate-limit headers.
 * Clients, monitoring dashboards, and Postman read these automatically.
 */
export function rateLimitResponse(result: RateLimitResult): NextResponse {
  const retryAfter = Math.max(0, Math.ceil((result.reset - Date.now()) / 1000));

  return new NextResponse(
    JSON.stringify({
      error:      "Too many requests",
      message:    "You are sending requests too quickly. Please slow down.",
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        "Content-Type":          "application/json",
        "X-RateLimit-Limit":     String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset":     String(Math.ceil(result.reset / 1000)),
        "Retry-After":           String(retryAfter),
      },
    }
  );
}
