import { useEffect, useRef, useState } from 'react';

// In-memory bearer token only (never persisted to localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'KamalWeb');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });
  let data: unknown = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export type RealtimeHandler = (event: string, data: unknown) => void;

export function useRealtimeEvents(onEvent: RealtimeHandler): boolean {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef<RealtimeHandler>(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      source = new EventSource('/api/events', { withCredentials: true });
      const events = [
        'connected',
        'appointment:created',
        'appointment:updated',
        'slot:changed',
        'queue:updated',
        'payment:updated',
        'catalog:updated',
        'settings:updated',
        'notification:created',
      ];
      source.onopen = () => {
        if (!closed) setConnected(true);
      };
      source.onerror = () => {
        if (!closed) setConnected(false);
        source?.close();
        if (!closed) {
          retryTimer = window.setTimeout(connect, 3500);
        }
      };
      for (const evtName of events) {
        source.addEventListener(evtName, (e) => {
          let parsed: unknown = null;
          try {
            parsed = JSON.parse((e as MessageEvent).data);
          } catch {
            parsed = null;
          }
          if (evtName === 'connected') {
            setConnected(true);
          }
          handlerRef.current(evtName, parsed);
        });
      }
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      source?.close();
    };
  }, []);

  return connected;
}
