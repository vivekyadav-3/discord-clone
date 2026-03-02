# NexusChat

A full-stack real-time communication platform built with Next.js, Socket.IO, Prisma, and Redis. Designed with authenticated WebSockets, distributed rate limiting, and horizontal scalability in mind.

---

## Key Engineering Decisions

These are the decisions worth knowing — each one made to solve a real problem, not to pad a feature list.

### 🔐 Authenticated WebSockets

Socket.IO connections are authenticated at the handshake level, before any event can be received.

The client fetches a short-lived Clerk session JWT and sends it in the socket's `auth` object on connection. The server verifies the JWT using Clerk's `verifyToken` helper, fetches the user's profile from the database, and stamps the verified identity onto `socket.data`. Every subsequent event handler reads from `socket.data` — the client-supplied `profileId` field in event payloads is never trusted.

**Why it matters:** Without this, any connected client could impersonate another user by setting `profileId` to an arbitrary value. Typing indicators, reactions, and presence events would all be spoofable.

### 🚀 Horizontal Scaling via Redis Pub/Sub

Socket.IO uses a Redis pub/sub adapter backed by an ioredis connection.

Without an adapter, each server instance maintains its own isolated socket state. User A on Instance 1 sends a message — only users also on Instance 1 see it. With the Redis adapter, every event emitted to a room is published to a Redis channel and fanned out to all subscribed instances.

```
Instance A  ──emit──▶  Redis pub/sub  ──▶  Instance B
                                      ──▶  Instance C
```

AOF persistence is enabled on Redis so the pub/sub infrastructure survives container restarts.

### 🛡 Distributed Rate Limiting

API routes are protected with a sliding-window rate limiter backed by the same Redis instance as the socket adapter. No separate paid service required.

| Route          | Limit     | Rationale                            |
| -------------- | --------- | ------------------------------------ |
| Send message   | 30 / 10 s | Generous for humans, strict for bots |
| Create server  | 5 / 1 h   | Prevents invite-link farming         |
| Create channel | 10 / 1 h  | Prevents channel flooding            |

Limits are scoped to `profileId`, not IP address. IP-based limits penalise multiple users behind a shared NAT (university Wi-Fi, corporate proxy). Per-account limits are more fair and more precise.

429 responses include standard `X-RateLimit-*` and `Retry-After` headers so clients can back off gracefully.

### ⚡ Real-Time Architecture

- **Optimistic UI** — emoji reactions update locally before the server confirms, then reconcile when the socket event arrives.
- **Cursor-based infinite scroll** — messages are paginated using a cursor (message ID), not page numbers. Page numbers break when new messages arrive mid-scroll.
- **Debounced typing indicators** — `typing:start` events are rate-limited to 2/second per socket. A 3-second timeout auto-clears stale indicators without a manual `typing:stop` event.
- **No `router.refresh()`** — message sends do not trigger a server component re-render. New messages arrive exclusively via the socket and are injected directly into TanStack Query's cache.

### 🧠 AI Channel Summaries

A "Catch Me Up" feature uses the Gemini API to summarise the last 100 messages in any channel. Useful for catching up after being away. The API endpoint is authenticated and protected by the same rate limiter as other routes.

---

## Architecture

```
Browser (Next.js client)
    │
    ├── REST requests ──────────────────────▶ Next.js App Router (API routes)
    │                                              │
    └── WebSocket connection ──────────────▶ Socket.IO (Pages Router custom server)
                                                   │
                    ┌──────────────────────────────┤
                    │                              │
             PostgreSQL                         Redis
           (via Prisma ORM)              ┌─────────────────┐
           - Messages                    │ Socket adapter  │ pub/sub fanout
           - Servers                     │ Rate limiters   │ sliding window
           - Members                     │ (same instance) │
           - Profiles                    └─────────────────┘
           - Conversations
```

---

## Tech Stack

**Frontend**

- Next.js 16 (App Router + Pages Router hybrid for Socket.IO)
- TanStack Query — server state, infinite pagination
- Socket.IO client — real-time events
- Framer Motion — animations
- Tailwind CSS + Radix UI — styling and components
- Clerk — authentication UI

**Backend**

- Next.js API routes
- Socket.IO — WebSocket server with Redis pub/sub adapter
- Prisma ORM — type-safe database access
- Zod — request schema validation

**Infrastructure**

- PostgreSQL — primary database
- Redis — Socket.IO pub/sub adapter + rate limiting
- Docker Compose — local development environment
- Clerk — JWT-based authentication and session management
- LiveKit — WebRTC voice and video
- Google Gemini — AI summaries

---

## Local Development

### Prerequisites

- Node.js 18+
- Docker Desktop

### 1. Clone and install

```bash
git clone <repo-url>
cd discordclone
npm install
```

### 2. Set up environment variables

Copy `.env.example` to `.env` and fill in the required values:

```bash
cp .env.example .env
```

Required variables:

```env
# Clerk — get from https://dashboard.clerk.com
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

# Database — auto-configured if using Docker below
DATABASE_URL=postgresql://postgres:password@localhost:5433/discordclone

# Redis — auto-configured if using Docker below
REDIS_URL=redis://localhost:6379

# App URL
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Gemini — get from https://aistudio.google.com
GEMINI_API_KEY=

# LiveKit — get from https://livekit.io (free tier available)
LIVEKIT_API_KEY=
LIVEKIT_API_SECRET=
NEXT_PUBLIC_LIVEKIT_URL=
```

### 3. Start infrastructure

```bash
docker compose up -d
```

This starts PostgreSQL (port 5433) and Redis (port 6379).

### 4. Run database migrations

```bash
npx prisma db push
npx prisma generate
```

### 5. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Scaling Considerations

The following design choices support horizontal scaling:

- **Stateless API routes** — no in-process state. Any instance can handle any request.
- **Redis socket adapter** — socket rooms and broadcasts are coordinated through Redis, not process memory. Adding more instances is a single deployment config change.
- **Rate limiters in Redis** — counters are stored in Redis, not per-process. A multi-instance deployment shares the same rate limit state; a user cannot get 3× the allowed requests by hitting different instances.
- **Profile-scoped rate limits** — limits are keyed by `profileId`, not IP. This is robust to NAT, VPNs, and shared networks.
- **Cursor-based pagination** — uses `createdAt` index + message ID cursor rather than `OFFSET`, which degrades at scale.
- **Soft deletes** — messages are flagged `deleted: true` rather than hard-deleted, preserving referential integrity and allowing audit history.

The current stack supports vertical scaling immediately and horizontal scaling with a load balancer (e.g. Nginx, Traefik) in front of multiple Next.js instances sharing one Redis and one PostgreSQL primary.

---

## Project Structure

```
src/
├── app/
│   ├── api/                # REST API routes (App Router)
│   │   ├── messages/       # Message CRUD + pagination
│   │   ├── servers/        # Server creation and management
│   │   ├── channels/       # Channel management
│   │   └── members/        # Member role management
│   └── (main)/             # Authenticated app pages
├── components/
│   ├── chat/               # Chat UI (messages, input, reactions, typing)
│   ├── navigation/         # Server + channel sidebar
│   ├── providers/          # Socket, query, theme, modal providers
│   └── modals/             # Server create, invite, member management, AI summary
├── hooks/
│   ├── use-chat-query.ts   # TanStack Query infinite scroll
│   ├── use-chat-socket.ts  # Real-time cache updates from socket events
│   └── use-typing-indicator.ts # Debounced typing events
├── lib/
│   ├── db.ts               # Prisma singleton
│   ├── redis.ts            # ioredis singleton (pub + sub clients)
│   ├── rate-limit.ts       # Sliding-window rate limiters
│   └── current-profile.ts  # Auth session → DB profile
├── pages/api/socket/
│   ├── io.ts               # Socket.IO server (auth middleware + event handlers)
│   └── messages/           # Socket-based message POST handler
└── types.ts                # Shared types (SocketData, NextApiResponseServerIo)
```

---

## Resume Summary

> Built a horizontally scalable real-time communication platform with JWT-authenticated WebSocket handshakes, Redis pub/sub socket distribution, distributed sliding-window rate limiting, and optimistic UI updates. Stack: Next.js, Socket.IO, Prisma, PostgreSQL, Redis, Clerk, LiveKit, Gemini AI.
