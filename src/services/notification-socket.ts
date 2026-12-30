import { io, type Socket } from "socket.io-client";
import { apiClient, getApiBaseUrl } from "@/services/auth.service";

/**
 * One live-notification connection per browser tab, shared by every bell.
 *
 * Vercel rewrites cannot carry WebSockets and the auth cookie is not sent to the
 * API host, so the socket connects straight to the backend and authenticates
 * with a 60 second ticket fetched through the normal (cookie) API.
 */
export interface NotificationListener {
  onNotification: (notification: unknown) => void;
  onConnect: () => void;
}

const FALLBACK_POLL_MS = 30_000;
const listeners = new Set<NotificationListener>();
let socket: Socket | null = null;
let ownerId: string | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
let pollTimer: ReturnType<typeof setInterval> | undefined;
let retryDelay = 2_000;

function socketTarget(): { url: string; path: string } {
  const api = new URL(getApiBaseUrl(), window.location.origin);
  // Required when NEXT_PUBLIC_API_URL is relative ("/api/v1").
  const direct = process.env.NEXT_PUBLIC_API_URL_SOCKET;
  const origin = direct ? new URL(direct, window.location.origin).origin : api.origin;
  return { url: `${origin}/notifications`, path: `${api.pathname.replace(/\/$/, "")}/socket.io` };
}

function close(): void {
  clearTimeout(reconnectTimer);
  clearInterval(pollTimer);
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
  ownerId = null;
}

function open(userId: string): void {
  ownerId = userId;
  const { url, path } = socketTarget();
  const current = io(url, {
    path,
    withCredentials: true,
    transports: ["websocket", "polling"],
    // Without this a blocked WebSocket upgrade never falls back to polling.
    tryAllTransports: true,
    auth: (send) => {
      apiClient
        .get<{ ticket: string }>("/notifications/socket-ticket")
        .then((response) => send({ ticket: response.data.ticket }))
        .catch(() => send({}));
    },
  });
  socket = current;

  current.on("connect", () => {
    listeners.forEach((listener) => listener.onConnect());
  });
  current.on("notification:new", (notification: unknown) => {
    retryDelay = 2_000;
    listeners.forEach((listener) => listener.onNotification(notification));
  });
  current.on("connect_error", (error) => {
    console.warn(`[IRS notifications] socket connection failed: ${error.message}`);
  });
  current.on("disconnect", (reason) => {
    // The server closes the socket on expiry or failed auth; Socket.IO does not
    // retry that case by itself. Back off so a bad setup cannot spin.
    if (reason !== "io server disconnect") return;
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => current.connect(), retryDelay);
    retryDelay = Math.min(retryDelay * 2, 60_000);
  });

  // Safety net: keep the bell up to date even while the socket is unavailable.
  pollTimer = setInterval(() => {
    if (!current.connected && document.visibilityState === "visible") {
      listeners.forEach((listener) => listener.onConnect());
    }
  }, FALLBACK_POLL_MS);
}

export function subscribeToNotifications(userId: string, listener: NotificationListener): () => void {
  if (socket && ownerId !== userId) close();
  listeners.add(listener);
  if (!socket) open(userId);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) close();
  };
}
