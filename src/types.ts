import { Server as NetServer, Socket } from "net";
import { NextApiResponse } from "next";
import { Server as SocketIOServer } from "socket.io";
import { Server, Member, Profile } from "@prisma/client";

export type ServerWithMembersWithProfiles = Server & {
  members: (Member & { profile: Profile })[];
};

export type NextApiResponseServerIo = NextApiResponse & {
  socket: Socket & {
    server: NetServer & {
      io: SocketIOServer;
    };
  };
};

/**
 * Typed shape stamped onto every socket by the auth middleware.
 * These values come from the verified Clerk JWT — never from the client.
 */
export interface SocketData {
  /** Clerk's userId (sub claim from JWT) */
  userId: string;
  /** Our DB profile id – fetched once on handshake */
  profileId: string;
  /** Display name – fetched once on handshake */
  profileName: string;
}
