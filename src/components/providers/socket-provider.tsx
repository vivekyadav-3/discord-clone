"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import { useAuth } from "@clerk/nextjs";
// @ts-ignore — socket.io-client types mismatch with Next.js bundler
import { io as ClientIO } from "socket.io-client";

type SocketContextType = {
  socket: any | null;
  isConnected: boolean;
};

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
});

export const useSocket = () => {
  return useContext(SocketContext);
};

export const SocketProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [socket, setSocket] = useState<any | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const { getToken, isLoaded, isSignedIn } = useAuth();

  // Stable connect function — recreated only if auth state changes
  const connect = useCallback(async () => {
    // Don't attempt connection until Clerk has resolved auth state
    if (!isLoaded || !isSignedIn) return;

    try {
      // Fetch a short-lived Clerk session JWT to authenticate the socket
      // handshake. The server verifies this in io.ts's auth middleware.
      const token = await getToken();

      if (!token) {
        console.warn("[SocketProvider] No Clerk token available — skipping socket connection.");
        return;
      }

      const socketInstance = new (ClientIO as any)(
        // Connect to the origin that served this page — not a hardcoded URL.
        // This works correctly in all environments:
        //   localhost:3000  → connects to localhost:3000
        //   ngrok URL       → connects to ngrok URL
        //   production URL  → connects to production URL
        // Using NEXT_PUBLIC_SITE_URL here caused cross-origin XHR errors (xhr poll error)
        // when the app was accessed from a different origin than the env var.
        typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL!,
        {
          path: "/api/socket/io",
          addTrailingSlash: false,
          // Pass the JWT in the handshake auth object.
          // The server reads this as socket.handshake.auth.token
          auth: { token },
          // Reconnect automatically if connection drops
          reconnection: true,
          reconnectionAttempts: 10,
          reconnectionDelay: 1_000,
          reconnectionDelayMax: 10_000,
        }
      );

      socketInstance.on("connect", () => {
        setIsConnected(true);
      });

      socketInstance.on("disconnect", () => {
        setIsConnected(false);
      });

      // If the server rejects the connection (e.g. invalid token),
      // Socket.IO fires a connect_error. Log it clearly so it's easy
      // to diagnose without polluting the console with a red exception.
      socketInstance.on("connect_error", (err: Error) => {
        console.error("[SocketProvider] Connection rejected by server:", err.message);
        setIsConnected(false);
      });

      setSocket(socketInstance);

      return socketInstance;
    } catch (err) {
      console.error("[SocketProvider] Failed to fetch auth token:", err);
    }
  }, [isLoaded, isSignedIn, getToken]);

  useEffect(() => {
    let socketInstance: any;

    connect().then((instance) => {
      socketInstance = instance;
    });

    return () => {
      socketInstance?.disconnect();
    };
  }, [connect]);

  const value = useMemo(
    () => ({ socket, isConnected }),
    [socket, isConnected]
  );

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
};
