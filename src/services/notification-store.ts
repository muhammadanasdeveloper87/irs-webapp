import { io, type Socket } from "socket.io-client";
import { apiClient, getApiBaseUrl } from "@/services/auth.service";
import store from "@/store";

/**
 * Notifications for the signed-in user, held outside React.
 * - History is fetched ONCE after login (and again only if the live connection
 *   dropped, to pick up anything missed). Opening the dropdown fetches nothing.
 * - Everything after that arrives over one Socket.IO connection.
 */
export interface NotificationRecord {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

interface State {
  items: NotificationRecord[];
  unreadCount: number;
  loading: boolean;
}

export const EMPTY_STATE: State = { items: [], unreadCount: 0, loading: false };
const STABLE_CONNECTION_MS = 10_000;

let state: State = EMPTY_STATE;
let ownerId: string | null = null;
let socket: Socket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
let retryDelay = 2_000;
let connectedAt = 0;
let missedEvents = false;
let unsubscribeAuth: (() => void) | undefined;
const listeners = new Set<() => void>();

function setState(next: Partial<State>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const getNotificationState = (): State => state;

export function subscribeNotificationState(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

async function loadHistory(): Promise<void> {
  const requestedFor = ownerId;
  setState({ loading: true });
  try {
    const response = await apiClient.get<{ data: NotificationRecord[]; unreadCount: number }>("/notifications?limit=10");
    if (requestedFor !== ownerId) return;
    const rows = response.data.data ?? [];
    // Keep anything the socket delivered while this request was in flight.
    const fetched = new Set(rows.map((item) => item.id));
    const early = state.items.filter((item) => !fetched.has(item.id) && !rows.some((row) => row.createdAt >= item.createdAt));
    setState({
      items: [...early, ...rows].slice(0, 10),
      unreadCount: (response.data.unreadCount ?? 0) + early.filter((item) => !item.readAt).length,
    });
  } catch {
    // Live updates still work; history is retried after the next reconnect.
    missedEvents = true;
  } finally {
    if (requestedFor === ownerId) setState({ loading: false });
  }
}

function socketTarget(): { url: string; path: string } {
  const api = new URL(getApiBaseUrl(), window.location.origin);
  // Only needed when NEXT_PUBLIC_API_URL is relative ("/api/v1").
  const direct = process.env.NEXT_PUBLIC_API_URL_SOCKET;
  const origin = direct ? new URL(direct, window.location.origin).origin : api.origin;
  return { url: `${origin}/notifications`, path: `${api.pathname.replace(/\/$/, "")}/socket.io` };
}

function connect(): void {
  const { url, path } = socketTarget();
  const current = io(url, {
    path,
    withCredentials: true,
    transports: ["websocket", "polling"],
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
    connectedAt = Date.now();
    if (missedEvents) {
      missedEvents = false;
      void loadHistory();
    }
  });
  current.on("notification:new", (notification: NotificationRecord) => {
    if (!notification?.id || state.items.some((item) => item.id === notification.id)) return;
    setState({
      items: [notification, ...state.items].slice(0, 10),
      unreadCount: state.unreadCount + (notification.readAt ? 0 : 1),
    });
  });
  current.on("connect_error", (error) => {
    console.warn(`[IRS notifications] socket connection failed: ${error.message}`);
  });
  current.on("disconnect", (reason) => {
    // Only a connection that really worked can have missed something. A server
    // that rejects the socket must not cause a stream of history requests.
    if (connectedAt && Date.now() - connectedAt > STABLE_CONNECTION_MS) {
      missedEvents = true;
      retryDelay = 2_000;
    }
    connectedAt = 0;
    // Socket.IO does not retry by itself when the server closed the socket.
    if (reason !== "io server disconnect") return;
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => current.connect(), retryDelay);
    retryDelay = Math.min(retryDelay * 2, 5 * 60_000);
  });
}

export function stopNotifications(): void {
  clearTimeout(reconnectTimer);
  unsubscribeAuth?.();
  unsubscribeAuth = undefined;
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
  ownerId = null;
  connectedAt = 0;
  missedEvents = false;
  retryDelay = 2_000;
  setState(EMPTY_STATE);
}

/** Safe to call from every bell on every page: only the first call does work. */
export function startNotifications(userId: string): void {
  if (ownerId === userId) return;
  stopNotifications();
  ownerId = userId;
  unsubscribeAuth = store.subscribe(() => {
    const user = (store.getState() as { auth: { user: { id: string } | null } }).auth.user;
    if (user?.id !== ownerId) stopNotifications();
  });
  connect();
  void loadHistory();
}

export async function markNotificationRead(id: string): Promise<void> {
  const target = state.items.find((item) => item.id === id);
  if (!target || target.readAt) return;
  await apiClient.patch(`/notifications/${encodeURIComponent(id)}/read`);
  const readAt = new Date().toISOString();
  setState({
    items: state.items.map((item) => (item.id === id ? { ...item, readAt } : item)),
    unreadCount: Math.max(0, state.unreadCount - 1),
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiClient.patch("/notifications/read-all");
  const readAt = new Date().toISOString();
  setState({ items: state.items.map((item) => ({ ...item, readAt: item.readAt || readAt })), unreadCount: 0 });
}
