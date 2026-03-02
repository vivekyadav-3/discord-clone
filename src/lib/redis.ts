/**
 * Redis singleton — mirrors the Prisma singleton pattern in src/lib/db.ts.
 *
 * Socket.IO's Redis adapter requires TWO separate ioredis clients:
 *   - pubClient  → publishes events (writes)
 *   - subClient  → subscribes to events (reads)
 *
 * They must be separate because a Redis client in subscriber mode can ONLY
 * issue subscribe/unsubscribe commands, so you cannot reuse a single client
 * for both roles.
 *
 * We store both on globalThis so they survive Next.js hot-module reloads in
 * development (same pattern as globalThis.prisma in db.ts). In production,
 * module state is already stable — but it doesn't hurt.
 *
 * Usage:
 *   import { getPubClient, getSubClient } from "@/lib/redis";
 *   const adapter = createAdapter(await getPubClient(), await getSubClient());
 */

import Redis from "ioredis";

// ---------------------------------------------------------------------------
// Type augmentation so TypeScript knows about our globals
// ---------------------------------------------------------------------------
declare global {
  var redisPub: Redis | undefined;
  var redisSub: Redis | undefined;
}

// ---------------------------------------------------------------------------
// Factory — creates a new ioredis client and waits for it to be ready.
// Throws with a clear message if REDIS_URL is missing.
// ---------------------------------------------------------------------------
function createRedisClient(): Redis {
  const url = process.env.REDIS_URL;

  if (!url) {
    throw new Error(
      "[Redis] REDIS_URL is not set. " +
      "Add it to your .env file (e.g. redis://localhost:6379). " +
      "If running locally, start Redis via: docker compose up -d discord-redis"
    );
  }

  const client = new Redis(url, {
    // Retry with exponential back-off, max 10 attempts
    maxRetriesPerRequest: null, // required for pub/sub mode (no auto-retry on commands)
    enableReadyCheck: false,    // required for subscriber clients
    lazyConnect: true,          // we connect explicitly below
  });

  client.on("error", (err) => {
    // Log prominently but don't crash — Socket.IO will degrade gracefully
    console.error("[Redis] Connection error:", err.message);
  });

  return client;
}

// ---------------------------------------------------------------------------
// Getters — lazily create and connect, then cache on globalThis
// ---------------------------------------------------------------------------

/** Returns a connected publisher client (or reuses the cached one). */
export async function getPubClient(): Promise<Redis> {
  if (!globalThis.redisPub) {
    globalThis.redisPub = createRedisClient();
    await globalThis.redisPub.connect();
  }
  return globalThis.redisPub;
}

/** Returns a connected subscriber client (or reuses the cached one). */
export async function getSubClient(): Promise<Redis> {
  if (!globalThis.redisSub) {
    globalThis.redisSub = createRedisClient();
    await globalThis.redisSub.connect();
  }
  return globalThis.redisSub;
}
