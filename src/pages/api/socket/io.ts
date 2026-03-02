import { Server as NetServer } from "http";
import { NextApiRequest } from "next";
import { Server as ServerIO } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { verifyToken } from "@clerk/nextjs/server";

import { NextApiResponseServerIo, SocketData } from "@/types";
import { db } from "@/lib/db";
import { getPubClient, getSubClient } from "@/lib/redis";

export const config = {
  api: {
    bodyParser: false,
  },
};

// ---------------------------------------------------------------------------
// Per-socket, in-memory rate limiter for real-time events
// Keeps a rolling 1-second window per socketId.
// NO Redis needed here — the state is intentionally local per instance.
// ---------------------------------------------------------------------------
interface RateWindow {
  count: number;
  resetAt: number;
}
const socketEventWindows = new Map<string, RateWindow>();

function checkEventRateLimit(socketId: string, maxPerSecond: number): boolean {
  const now = Date.now();
  const window = socketEventWindows.get(socketId);

  if (!window || now > window.resetAt) {
    socketEventWindows.set(socketId, { count: 1, resetAt: now + 1_000 });
    return true;
  }

  if (window.count >= maxPerSecond) return false;
  window.count++;
  return true;
}

// Clean up stale entries every 60 s to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [id, w] of socketEventWindows) {
    if (now > w.resetAt + 5_000) socketEventWindows.delete(id);
  }
}, 60_000);

// ---------------------------------------------------------------------------
// Redis-backed reaction store
// ---------------------------------------------------------------------------
//
// WHY REDIS INSTEAD OF IN-MEMORY?
// An in-memory JS object (const reactionStore = {}) is wiped on every server
// restart. It also breaks the moment you run two Node.js instances, because
// each instance has its own private memory — they can't see each other's data.
//
// Redis is a shared, external store that ALL instances read from and write to.
// Reactions now survive restarts and work correctly at scale.
//
// DATA STRUCTURE — Redis Hash:
//   Key:   reactions:{messageId}       (one key per message)
//   Field: emoji string  e.g. "👍"
//   Value: JSON array of profileIds    e.g. '["prof_a","prof_b"]'
//
// One HGETALL command reads every emoji for a message in a single round-trip.

/**
 * Toggles a user's reaction on a message in Redis and returns the full
 * updated reaction list for broadcasting to the channel room.
 */
async function toggleReactionInRedis(
  messageId: string,
  emoji: string,
  profileId: string,
): Promise<Array<{ emoji: string; count: number; userIds: string[] }>> {
  const client = await getPubClient();
  const key    = `reactions:${messageId}`;

  // Step 1 — Read who has already reacted with this emoji (or [] if nobody)
  const raw     = await client.hget(key, emoji);
  const userIds: string[] = raw ? JSON.parse(raw) : [];

  // Step 2 — Toggle: remove the profileId if present, add it if not
  const index = userIds.indexOf(profileId);
  if (index !== -1) {
    userIds.splice(index, 1);   // already reacted → un-react
  } else {
    userIds.push(profileId);    // not reacted yet  → react
  }

  // Step 3 — Persist back. If nobody reacted, delete the field entirely (clean up)
  if (userIds.length === 0) {
    await client.hdel(key, emoji);
  } else {
    await client.hset(key, emoji, JSON.stringify(userIds));
  }

  // Step 4 — Fetch ALL reactions for this message in one round-trip
  const allFields = await client.hgetall(key);

  // Step 5 — Format into the shape the frontend expects
  if (!allFields) return [];
  return Object.entries(allFields)
    .map(([em, val]) => {
      const ids: string[] = JSON.parse(val);
      return { emoji: em, count: ids.length, userIds: ids };
    })
    .filter((r) => r.count > 0);   // safety: skip any empty entries
}

// ---------------------------------------------------------------------------
// Authorization helper
// ---------------------------------------------------------------------------

/**
 * Returns true if the given profileId is a member of the server
 * that owns the given channelId.
 *
 * WHY: Socket.IO rooms are just string keys. Without this check, any
 * authenticated user could call socket.emit("channel:join", someChannelId)
 * from DevTools and start receiving messages from a private channel.
 *
 * HOW: We ask Prisma to find the channel AND confirm the profile is a
 * member of that channel's server — all in a single query using nested
 * `where` filters. If no row is found, access is denied.
 */
async function isAuthorizedForChannel(
  channelId: string,
  profileId: string,
): Promise<boolean> {
  const channel = await db.channel.findFirst({
    where: {
      id: channelId,
      server: {               // the channel belongs to a server...
        members: {            // ...and that server must have a member...
          some: {
            profileId,        // ...whose profileId matches the logged-in user
          },
        },
      },
    },
    select: { id: true },     // we only need to know it exists — no extra data
  });

  return channel !== null;    // found = authorized, null = not a member
}

// ---------------------------------------------------------------------------
// Socket.IO handler
// ---------------------------------------------------------------------------
const ioHandler = async (req: NextApiRequest, res: NextApiResponseServerIo) => {
  if (!res.socket.server.io) {
    const httpServer: NetServer = res.socket.server as any;

    // Build an explicit CORS allowlist instead of using "*".
    // "*" means ANY website could open a socket connection to our server.
    // Even though we verify JWTs, it's still bad practice — it allows
    // random sites to probe our socket endpoint or flood reconnections.
    //
    // We always allow localhost (for local dev), and add the public URL
    // from the environment variable when it exists (ngrok / production).
    const allowedOrigins = [
      "http://localhost:3000",
      "http://localhost",
    ];
    if (process.env.NEXT_PUBLIC_SITE_URL) {
      allowedOrigins.push(process.env.NEXT_PUBLIC_SITE_URL);
    }

    const io = new ServerIO(httpServer, {
      path: "/api/socket/io",
      // @ts-ignore — addTrailingSlash is valid but not yet in the type stubs
      addTrailingSlash: false,
      connectTimeout: 10_000,
      cors: {
        origin: allowedOrigins,   // ✅ only our known domains
        methods: ["GET", "POST"],
      },
    });

    // -----------------------------------------------------------------------
    // REDIS ADAPTER
    // Must be set BEFORE auth middleware and event handlers so that all
    // socket operations (join, leave, emit, broadcast) are routed through
    // Redis pub/sub. This is what makes horizontal scaling work:
    //
    //   Instance A emits → Redis pub channel → Instance B receives → forwards
    //
    // Without this, Instance A and Instance B have isolated socket state and
    // users on different instances never see each other's messages.
    // -----------------------------------------------------------------------
    const [pubClient, subClient] = await Promise.all([
      getPubClient(),
      getSubClient(),
    ]);
    io.adapter(createAdapter(pubClient, subClient));

    // Runs synchronously before any event can be emitted.
    // Verifies the Clerk session JWT and fetches the profile from DB.
    // Sets socket.data so all downstream handlers use verified identity only.
    // -----------------------------------------------------------------------
    io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth?.token as string | undefined;

        if (!token) {
          return next(new Error("AUTH_MISSING: No token provided on handshake."));
        }

        // Verify the Clerk session JWT using the top-level helper.
        // verifyToken is a standalone export in @clerk/nextjs/server v6 —
        // it is NOT a method on ClerkClient.
        const payload = await verifyToken(token, {
          secretKey: process.env.CLERK_SECRET_KEY!,
        });
        const userId = payload.sub;

        if (!userId) {
          const err: any = new Error("AUTH_INVALID");
          err.data = { detail: "Token has no subject claim." };
          return next(err);
        }

        // Fetch profile once — all future handlers read from socket.data
        const profile = await db.profile.findUnique({
          where: { userId },
          select: { id: true, name: true },
        });

        if (!profile) {
          const err: any = new Error("AUTH_NO_PROFILE");
          err.data = { detail: "No profile found for this user in DB." };
          return next(err);
        }

        // Stamp verified identity onto the socket
        (socket.data as SocketData) = {
          userId,
          profileId: profile.id,
          profileName: profile.name,
        };

        console.log("[SOCKET_AUTH] Successfully authenticated:", profile.name);
        next(); // ✅ Authenticated
      } catch (err: any) {
        console.error("[SOCKET_AUTH_ERROR] Verification failed:", err?.message ?? err);
        const nextErr: any = new Error("AUTH_FAILED");
        nextErr.data = { detail: "Token verification crashed", error: String(err?.message) };
        next(nextErr);
      }
    });

    // -----------------------------------------------------------------------
    // EVENT HANDLERS
    // All handlers use socket.data.profileId (verified) — NEVER data.profileId
    // -----------------------------------------------------------------------
    io.on("connection", (socket) => {
      const { profileId, profileName } = socket.data as SocketData;

      // ----- Channel presence -----
      socket.on("channel:join", async (channelId: string) => {
        // Basic type guard — never trust client input
        if (typeof channelId !== "string" || channelId.length > 100) return;

        // 🔐 Authorization check: confirm this user is actually a member
        // of the server that owns this channel before joining the room.
        const authorized = await isAuthorizedForChannel(channelId, profileId);
        if (!authorized) {
          // Silently ignore — don't tell the attacker why it failed
          console.warn(`[SOCKET] Unauthorized channel:join attempt by ${profileId} for channel ${channelId}`);
          return;
        }

        socket.join(channelId);
      });

      socket.on("channel:leave", (channelId: string) => {
        if (typeof channelId !== "string") return;
        socket.leave(channelId);
      });

      // ----- Typing indicators -----
      // Rate-limited: max 2 typing:start events per second per socket
      socket.on("typing:start", (data: { channelId: string }) => {
        if (!checkEventRateLimit(socket.id, 2)) return;
        if (typeof data?.channelId !== "string") return;

        socket.to(data.channelId).emit(`typing:${data.channelId}:start`, {
          profileId,          // ← from verified socket.data
          name: profileName,  // ← from verified socket.data
        });
      });

      socket.on("typing:stop", (data: { channelId: string }) => {
        if (typeof data?.channelId !== "string") return;

        socket.to(data.channelId).emit(`typing:${data.channelId}:stop`, {
          profileId,          // ← from verified socket.data
        });
      });

      // ----- Emoji reactions (Redis-backed) -----
      // Rate-limited: max 10 reaction toggles per second per socket.
      // Handler is async because we await Redis reads/writes.
      socket.on(
        "reaction:toggle",
        async (data: { messageId: string; channelId: string; emoji: string }) => {
          if (!checkEventRateLimit(socket.id, 10)) return;

          const { messageId, channelId, emoji } = data ?? {};
          if (
            typeof messageId !== "string" ||
            typeof channelId !== "string" ||
            typeof emoji     !== "string" ||
            emoji.length > 10             // guard against huge payloads
          ) return;

          // toggleReactionInRedis handles read → toggle → write → read all
          // in one place. profileId comes from verified socket.data — never
          // from the client payload, so it can't be spoofed.
          const updatedReactions = await toggleReactionInRedis(
            messageId,
            emoji,
            profileId,   // ← always the verified identity from socket.data
          );

          // Broadcast updated reactions to everyone in the channel room
          io.to(channelId).emit(`reaction:${messageId}`, updatedReactions);
        }
      );

      // Clean up rate-limit window when socket disconnects
      socket.on("disconnect", () => {
        socketEventWindows.delete(socket.id);
      });
    });

    res.socket.server.io = io;
  }

  res.end();
};

export default ioHandler;
